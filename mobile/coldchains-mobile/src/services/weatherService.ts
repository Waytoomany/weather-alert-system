import { WeatherData, Route, RouteMapData, RouteWeatherPoint } from '../types';
import { authService } from './authService';
import { offlineSyncService } from './offlineSyncService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import api from './api';

type CacheEntry<T> = {
  data: T;
  timestamp: number;
};

const isValidNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const cacheData = async <T>(key: string, data: T) => {
  try {
    const cacheValue = JSON.stringify({
      data,
      timestamp: Date.now(),
    } satisfies CacheEntry<T>);
    await AsyncStorage.setItem(key, cacheValue);
  } catch (e) {
    console.error('Caching error:', e);
  }
};

const getCachedData = async <T>(key: string, ttl?: number): Promise<CacheEntry<T> | null> => {
  try {
    const cached = await AsyncStorage.getItem(key);
    if (!cached) return null;

    const parsed = JSON.parse(cached) as Partial<CacheEntry<T>>;
    if (typeof parsed.timestamp !== 'number' || !('data' in parsed)) {
      return null;
    }

    if (ttl && Date.now() - parsed.timestamp > ttl) {
      console.log(`Cache expired for ${key}`);
      return null;
    }

    return parsed as CacheEntry<T>;
  } catch {
    return null;
  }
};

const CACHE_KEYS = {
  ROUTES: 'cache_routes',
  CURRENT_WEATHER: 'cache_current_weather_',
  ROUTE_MAP: 'cache_route_map_',
  ROUTE_WEATHER: 'cache_route_weather_',
};

const CACHE_TTL = {
  ROUTES: 5 * 60 * 1000,
  WEATHER: 10 * 60 * 1000,
  MAP: 60 * 60 * 1000,
};

// In-memory cache for the current session to avoid redundant calls within the same refresh cycle
const sessionCache: Record<string, { data: any, timestamp: number }> = {};
const SESSION_CACHE_TTL = 30 * 1000; // 30 seconds for deduplication

const normalizeCoord = (val: number) => Math.round(val * 1000) / 1000;

api.interceptors.request.use(
    async (config) => {
      const token = await authService.getToken();
      if (token) {
        if (config.headers && typeof (config.headers as any).set === 'function') {
          (config.headers as any).set('Authorization', `Bearer ${token}`);
        } else {
          config.headers = {
            ...(config.headers || {}),
            Authorization: `Bearer ${token}`,
          } as any;
        }
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => response,
    async (error) => {
      const { config, response } = error;

      if (response && response.status === 401) {
        await authService.logout();
      }

      if (config && (!response || (response.status >= 500 && response.status <= 599))) {
        // Only retry GET requests to avoid repeated POST/PUT side effects under load
        if (config.method?.toLowerCase() !== 'get') {
          return Promise.reject(error);
        }

        (config as any).__retryCount = (config as any).__retryCount || 0;

        if ((config as any).__retryCount < 2) { // Reduced from 3 to 2 retries
          (config as any).__retryCount += 1;
          const delay = Math.pow(2, (config as any).__retryCount) * 1000;
          console.log(`[API] Retrying ${config.url} (${(config as any).__retryCount}/2) in ${delay}ms`);
          await new Promise(resolve => setTimeout(resolve, delay));
          return api(config);
        }
      }

      return Promise.reject(error);
    }
);

export const weatherService = {
  getCurrentWeather: async (lat: number, lon: number): Promise<WeatherData> => {
    const nLat = normalizeCoord(lat);
    const nLon = normalizeCoord(lon);
    const cacheKey = `${nLat}_${nLon}`;
    
    // Check session cache first (deduplication)
    if (sessionCache[cacheKey] && Date.now() - sessionCache[cacheKey].timestamp < SESSION_CACHE_TTL) {
      console.log(`[WeatherService] Returning session-cached weather for ${nLat}, ${nLon}`);
      return sessionCache[cacheKey].data;
    }

    try {
      console.log(`[WeatherService] Fetching current weather for ${nLat}, ${nLon} (normalized)`);
      const response = await api.get<WeatherData>(`/driver/current-weather`, {
        params: { lat: nLat, lon: nLon },
      });
      
      // Update both caches
      sessionCache[cacheKey] = { data: response.data, timestamp: Date.now() };
      await cacheData(`${CACHE_KEYS.CURRENT_WEATHER}${nLat}_${nLon}`, response.data);
      
      return response.data;
    } catch (error: any) {
      console.error(`[WeatherService] Failed to fetch current weather for ${nLat}, ${nLon}:`, error.message);
      const cached = await getCachedData<WeatherData>(`${CACHE_KEYS.CURRENT_WEATHER}${nLat}_${nLon}`, CACHE_TTL.WEATHER);
      if (cached) {
        console.log(`[WeatherService] Using persistent cached weather for ${nLat}, ${nLon}`);
        return cached.data;
      }
      throw error;
    }
  },

  getDriverRoutes: async (username: string): Promise<Route[]> => {
    try {
      const response = await api.get<Route[]>(`/driver/routes`, {
        params: { username },
      });

      await cacheData(`${CACHE_KEYS.ROUTES}${username}`, response.data);
      return response.data;
    } catch (error) {
      const cached = await getCachedData<Route[]>(`${CACHE_KEYS.ROUTES}${username}`, CACHE_TTL.ROUTES);
      if (cached) return cached.data;
      throw error;
    }
  },

  getRouteMap: async (username: string, routeId: number): Promise<RouteMapData> => {
    try {
      const response = await api.get<RouteMapData>(`/driver/route-map`, {
        params: { username, routeId },
      });
      await cacheData(`${CACHE_KEYS.ROUTE_MAP}${username}_${routeId}`, response.data);
      return response.data;
    } catch (error) {
      const cached = await getCachedData<RouteMapData>(`${CACHE_KEYS.ROUTE_MAP}${username}_${routeId}`, CACHE_TTL.MAP);
      if (cached) return cached.data;
      throw error;
    }
  },

  getRouteWeather: async (username: string, routeId: number, stride: number = 10): Promise<RouteWeatherPoint[]> => {
    try {
      const response = await api.get<{ points: RouteWeatherPoint[] } | RouteWeatherPoint[]>(`/driver/route-weather`, {
        params: { username, routeId, stride },
      });

      const points = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.points)
          ? response.data.points
          : [];

      await cacheData(`${CACHE_KEYS.ROUTE_WEATHER}${username}_${routeId}`, points);
      return points;
    } catch (error) {
      const cached = await getCachedData<RouteWeatherPoint[]>(`${CACHE_KEYS.ROUTE_WEATHER}${username}_${routeId}`, CACHE_TTL.WEATHER);
      if (cached) return cached.data;
      throw error;
    }
  },

  registerPushToken: async (username: string, pushToken: string): Promise<void> => {
    try {
      await api.post(`/driver/device-token`, {
        username: username.trim(),
        pushToken: pushToken.trim(),
        platform: Platform.OS,
      });
    } catch (error) {
      console.error('Failed to register push token:', error);
    }
  },

  updateLocation: async (username: string, lat: number, lng: number, routeId?: number): Promise<void> => {
    try {
      if (!username.trim() || !isValidNumber(lat) || !isValidNumber(lng)) {
        console.warn('[WeatherService] Invalid location data or missing username, skipping update');
        return;
      }

      const lastLoc = await AsyncStorage.getItem('last_heartbeat_location');
      if (lastLoc) {
        const { lat: lLat, lng: lLng, ts } = JSON.parse(lastLoc);
        const dist = getDistance(lat, lng, lLat, lLng);
        const timeDiff = Date.now() - ts;

        if (dist < 50 && timeDiff < 5 * 60 * 1000) {
          // Skip update if user hasn't moved much and it's been less than 5 mins
          return;
        }
      }

      console.log(`[WeatherService] Sending location update for ${username} (Route: ${routeId || 'none'})`);
      const locationData = {
        username: username.trim(),
        lat,
        lng,
        routeId,
        timestamp: Date.now(), // Include timestamp for backend logging if needed
      };

      try {
        await api.post(`/driver/location`, locationData);
      } catch (error: any) {
        // If it's a network error or 5xx, queue it
        if (!error.response || (error.response.status >= 500 && error.response.status <= 599)) {
          console.log('[WeatherService] Offline or server error, queuing location update');
          await offlineSyncService.addToQueue('POST', `/driver/location`, locationData);
        } else {
          throw error;
        }
      }

      await AsyncStorage.setItem(
          'last_heartbeat_location',
          JSON.stringify({ lat, lng, ts: Date.now() })
      );
    } catch (error: any) {
      console.error('[WeatherService] Failed to update location heartbeat:', error.message);
    }
  }
};

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const earthRadiusMeters = 6371e3;
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) *
      Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusMeters * c;
}