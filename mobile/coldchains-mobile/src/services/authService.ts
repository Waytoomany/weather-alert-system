import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'user_token';
const USERNAME_KEY = 'username';

const SECURE_STORE_OPTIONS = {
  keychainService: 'coldchains.auth',
} as const;

export const authService = {
  setToken: async (token: string) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token, SECURE_STORE_OPTIONS);
  },

  getToken: async () => {
    return await SecureStore.getItemAsync(TOKEN_KEY, SECURE_STORE_OPTIONS);
  },

  setUsername: async (username: string) => {
    await SecureStore.setItemAsync(USERNAME_KEY, username, SECURE_STORE_OPTIONS);
  },

  getUsername: async () => {
    return await SecureStore.getItemAsync(USERNAME_KEY, SECURE_STORE_OPTIONS);
  },

  logout: async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY, SECURE_STORE_OPTIONS);
    await SecureStore.deleteItemAsync(USERNAME_KEY, SECURE_STORE_OPTIONS);
    // Also clear basic AsyncStorage items that should be user-specific or reset on logout
    try {
      await AsyncStorage.removeItem('active_route_id');
      await AsyncStorage.removeItem('last_heartbeat_location');
    } catch (e) {
      console.warn('Failed to clear AsyncStorage on logout', e);
    }
  },

  isLoggedIn: async () => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY, SECURE_STORE_OPTIONS);
    return !!token;
  },
};
