import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import 'react-native-gesture-handler';
import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import RouteMapScreen from './src/screens/RouteMapScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { authService } from './src/services/authService';
import { weatherService } from './src/services/weatherService';
import { API_BASE_URL } from './src/config';
import { ThemeProvider } from './src/context/ThemeContext';
import { offlineSyncService } from './src/services/offlineSyncService';
// import NetInfo from '@react-native-community/netinfo';

console.log('API_BASE_URL =', API_BASE_URL);

const LOCATION_TASK_NAME = 'background-location-task';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: false, // Don't show pop-up alert when app is in the foreground
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: any) => {
  if (error) {
    console.error('Background location task error:', error);
    return;
  }

  if (data) {
    const { locations } = data;
    const location = locations[0];

    if (location) {
      const username = await authService.getUsername();

      if (username) {
        const cachedRouteData = await AsyncStorage.getItem('active_route_id');
        const routeId = cachedRouteData ? parseInt(cachedRouteData, 10) : undefined;

        await weatherService.updateLocation(
            username,
            location.coords.latitude,
            location.coords.longitude,
            routeId
        );
      }
    }

    console.log('[Background Location Update]', locations);
  }
});

const Stack = createStackNavigator();

async function registerForPushNotificationsAsync(): Promise<string | null> {
  let token: string | null = null;

  if (!Device.isDevice) {
    console.log('Must use physical device for Push Notifications');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('Failed to get push token for push notification!');
    return null;
  }

  const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

  if (!projectId || typeof projectId !== 'string') {
    console.warn('Expo projectId not found, skipping push token registration');
    return null;
  }

  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    console.log('Expo Push Token:', token);
  } catch (error) {
    console.warn('Failed to get Expo push token, skipping for now:', error);
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  return token;
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Initial sync on app load
    void offlineSyncService.sync();

    // 2. Periodic sync every 5 minutes while app is in foreground
    const syncInterval = setInterval(() => {
      void offlineSyncService.sync();
    }, 5 * 60 * 1000);

    return () => {
      clearInterval(syncInterval);
    };
  }, []);

  useEffect(() => {
    const checkLoginStatus = async () => {
      try {
        const loggedIn = await authService.isLoggedIn();

        if (loggedIn) {
          const user = await authService.getUsername();
          setUsername(user || '');
          setIsLoggedIn(true);

          const token = await registerForPushNotificationsAsync();
          if (token && user) {
            await weatherService.registerPushToken(user, token);
          }

          const activeRouteId = await AsyncStorage.getItem('active_route_id');
          if (activeRouteId) {
            console.log(`[Startup] Resuming background tracking for route ${activeRouteId} and user ${user}`);
            const { status } = await Location.requestBackgroundPermissionsAsync();

            if (status === 'granted') {
              await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
                accuracy: Location.Accuracy.Balanced,
                timeInterval: 30000,
                distanceInterval: 100,
                showsBackgroundLocationIndicator: true,
                foregroundService: {
                  notificationTitle: 'ColdChains Tracking (Resumed)',
                  notificationBody: 'Continuing weather risk monitoring.',
                },
              });
              console.log('[Startup] Background location updates started.');
            } else {
              console.warn('[Startup] Background location permission not granted, cannot resume tracking.');
            }
          } else {
            console.log('[Startup] No active route found to resume tracking.');
          }
        }
      } catch (error) {
        console.error('Failed to check login status:', error);
      } finally {
        setLoading(false);
      }
    };

    void checkLoginStatus();
  }, []);

  const handleLogin = async (user: string) => {
    setUsername(user);
    setIsLoggedIn(true);

    try {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        await weatherService.registerPushToken(user, token);
      }
    } catch (error) {
      console.error('Failed to register push token after login:', error);
    }
  };

  const handleLogout = async () => {
    try {
      const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
      if (started) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }

      await AsyncStorage.removeItem('active_route_id');
      await AsyncStorage.removeItem('last_heartbeat_location');
    } catch (e) {
      console.error('Error stopping background tasks during logout:', e);
    }

    await authService.logout();
    setUsername('');
    setIsLoggedIn(false);
  };

  if (loading) {
    return null;
  }

  return (
      <ThemeProvider>
        <NavigationContainer>
          <StatusBar style="auto" />
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {!isLoggedIn ? (
                <Stack.Screen name="Login">
                  {(props) => <LoginScreen {...props} onLogin={handleLogin} />}
                </Stack.Screen>
            ) : (
                <>
                  <Stack.Screen name="Dashboard">
                    {(props) => (
                        <DashboardScreen
                            {...props}
                            username={username}
                            onLogout={handleLogout}
                        />
                    )}
                  </Stack.Screen>

                  <Stack.Screen name="RouteMap">
                    {(props) => <RouteMapScreen {...props} username={username} />}
                  </Stack.Screen>

                  <Stack.Screen name="Settings">
                    {(props) => (
                        <SettingsScreen
                            {...props}
                            username={username}
                            onLogout={handleLogout}
                        />
                    )}
                  </Stack.Screen>
                </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </ThemeProvider>
  );
}