import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './api';
// import NetInfo from '@react-native-community/netinfo';
import { Platform } from 'react-native';

const SYNC_QUEUE_KEY = 'offline_sync_queue';

export type SyncAction = {
  id: string;
  type: 'POST' | 'PUT' | 'DELETE';
  url: string;
  data: any;
  timestamp: number;
};

class OfflineSyncService {
  private isSyncing = false;

  async addToQueue(type: SyncAction['type'], url: string, data: any) {
    try {
      const queue = await this.getQueue();
      const newAction: SyncAction = {
        id: Math.random().toString(36).substring(7),
        type,
        url,
        data,
        timestamp: Date.now(),
      };
      
      // For location updates, we might want to keep only the latest one to avoid spamming the server
      // but the user said "keeps a log of locations and stuff they do", so we should keep them.
      // However, if there are too many, we might want to prune or batch.
      
      queue.push(newAction);
      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
      console.log(`[OfflineSync] Added ${type} ${url} to queue. Queue size: ${queue.length}`);
      
      // Try to sync immediately if we might be back online
      this.sync();
    } catch (error) {
      console.error('[OfflineSync] Failed to add to queue:', error);
    }
  }

  async getQueue(): Promise<SyncAction[]> {
    try {
      const stored = await AsyncStorage.getItem(SYNC_QUEUE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }

  async sync() {
    if (this.isSyncing) return;
    
    // For now, we rely on the caller to check connectivity or just let axios fail if truly offline
    // Since we don't have @react-native-community/netinfo installed yet.
    
    this.isSyncing = true;
    console.log('[OfflineSync] Starting sync...');

    try {
      let queue = await this.getQueue();
      if (queue.length === 0) {
        this.isSyncing = false;
        return;
      }

      const remainingQueue: SyncAction[] = [];
      
      for (const action of queue) {
        try {
          if (action.type === 'POST') {
            await api.post(action.url, action.data);
          } else if (action.type === 'PUT') {
            await api.put(action.url, action.data);
          } else if (action.type === 'DELETE') {
            await api.delete(action.url, { data: action.data });
          }
          console.log(`[OfflineSync] Successfully synced ${action.type} ${action.url}`);
        } catch (error: any) {
          // If it's a 4xx error (except 401/429), it might be a bad request, so don't retry forever
          if (error.response && error.response.status >= 400 && error.response.status < 500 && error.response.status !== 401 && error.response.status !== 429) {
            console.error(`[OfflineSync] Permanent failure for ${action.type} ${action.url}:`, error.message);
            continue; // Don't add to remainingQueue
          }
          
          console.log(`[OfflineSync] Temporary failure for ${action.type} ${action.url}, will retry later:`, error.message);
          remainingQueue.push(action);
        }
      }

      await AsyncStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remainingQueue));
      console.log(`[OfflineSync] Sync finished. Remaining items: ${remainingQueue.length}`);
    } catch (error) {
      console.error('[OfflineSync] Sync failed:', error);
    } finally {
      this.isSyncing = false;
    }
  }
}

export const offlineSyncService = new OfflineSyncService();
