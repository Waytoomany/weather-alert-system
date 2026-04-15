import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  AppState,
  StatusBar,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Callout, Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { weatherService } from '../services/weatherService';
import { authService } from '../services/authService';
import { RouteMapData, RouteWeatherPoint, WeatherData } from '../types';
import { useTheme } from '../context/ThemeContext';
import { APP_CONFIG, THEME } from '../config';

const RouteMapScreen = ({ route, navigation, username }: any) => {
  const { colors, isDarkMode } = useTheme();
  const { routeId } = route.params;

  const [mapData, setMapData] = useState<RouteMapData | null>(null);
  const [weatherPoints, setWeatherPoints] = useState<RouteWeatherPoint[]>([]);
  const [currentWeather, setCurrentWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  const locationRef = useRef<Location.LocationObject | null>(null);
  const hasInitializedRef = useRef(false);
  const mapRef = useRef<MapView>(null);

  const CURRENT_WEATHER_REFRESH_MS = 60000;
  const ROUTE_WEATHER_REFRESH_MS = APP_CONFIG.refreshIntervalRouteWeatherMs;

  const getDriverRiskColor = (risk: string) => {
    switch ((risk || '').toLowerCase()) {
      case 'extreme':
      case 'critical':
      case 'r':
      case 'red':
        return '#C65A5A';
      case 'high':
      case 'warning':
      case 'y':
      case 'yellow':
        return '#D4A017';
      case 'medium':
        return '#C2B24A';
      case 'low':
      case 'g':
      case 'green':
      default:
        return '#4F8A5B';
    }
  };

  const openInMaps = async (lat: number, lng: number) => {
    const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

    try {
      await Linking.openURL(googleUrl);
    } catch (error) {
      console.error('Failed to open maps:', error);
      void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
    }
  };

  const openRouteInMaps = async () => {
    if (!mapData?.stops || mapData.stops.length === 0) {
      console.warn('No stops available for navigation');
      return;
    }

    const orderedStops = [...mapData.stops].sort((a, b) => a.order - b.order);
    const destination = orderedStops[orderedStops.length - 1];
    const intermediateStops = orderedStops.slice(0, -1);
    const latestLocation = locationRef.current;
    const origin = latestLocation
      ? `${latestLocation.coords.latitude},${latestLocation.coords.longitude}`
      : undefined;

    try {
      const waypoints = intermediateStops
        .slice(0, 8)
        .map((stop) => `${stop.lat},${stop.lng}`)
        .join('|');

      const googleUrl = origin
        ? `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination.lat},${destination.lng}&travelmode=driving${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ''}`
        : `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=driving${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ''}`;

      await Linking.openURL(googleUrl);
    } catch (error) {
      console.error('Failed to open full route in maps:', error);
      void openInMaps(destination.lat, destination.lng);
    }
  };

  const lastRouteFetchRef = useRef<number>(0);
  const lastCurrentWeatherFetchRef = useRef<number>(0);
  const lastLocationUpdateRef = useRef<number>(0);

  const fetchMapData = useCallback(async (reason: string = 'unknown') => {
    try {
      console.log(`[DEBUG_LOG] [${reason}] Fetching map data with:`, { username, routeId });
      await AsyncStorage.setItem('active_route_id', routeId.toString());

      const mReq = await weatherService.getRouteMap(username, routeId);
      setMapData(mReq);
      return mReq;
    } catch (error: any) {
      console.error('Error fetching route map:', error?.response?.status);
      console.error('Error details:', error?.response?.data || error.message);
      return null;
    }
  }, [username, routeId]);

  const fetchRouteWeather = useCallback(async (currentMapData?: RouteMapData, reason: string = 'unknown') => {
    try {
      // Use mapData from state if currentMapData is not provided
      // NOTE: We use mapData from closure which might be stale if called immediately after setMapData,
      // but we typically pass mReq in those cases.
      const activeMapData = currentMapData || mapData;
      if (!activeMapData) {
        console.warn(`[DEBUG_LOG] [${reason}] No map data available to determine stride for weather`);
        return;
      }

      const geometryCount = activeMapData.geometry?.length || 0;
      let stride = 25;
      if (geometryCount > 1000) stride = 50;
      if (geometryCount > 2500) stride = 75;

      console.log(`[DEBUG_LOG] [${reason}] Fetching route weather. Stride ${stride} for ${geometryCount} points`);

      const wReq = await weatherService.getRouteWeather(username, routeId, stride);
      setWeatherPoints(wReq);
    } catch (error: any) {
      console.error('Error fetching route weather:', error?.response?.status);
      console.error('Error details:', error?.response?.data || error.message);
    }
  }, [username, routeId]); // Removed mapData from dependencies

  const updateWeatherAtLocation = useCallback(async (lat: number, lon: number, reason: string = 'unknown') => {
    const now = Date.now();
    lastCurrentWeatherFetchRef.current = now;
    try {
      console.log(`[DEBUG_LOG] [${reason}] Fetching current weather at ${lat}, ${lon}`);
      const data = await weatherService.getCurrentWeather(lat, lon);
      setCurrentWeather(data);
    } catch (error) {
      console.error('Error fetching current weather:', error);
    }
  }, []);

  const startBackgroundLocation = useCallback(async () => {
    const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
    if (foregroundStatus !== 'granted') {
      console.error('Foreground location permission denied');
      return;
    }

    const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
    if (backgroundStatus !== 'granted') {
      console.warn('Background location permission denied. Tracking will only work in foreground.');
      return;
    }

    const LOCATION_TASK_NAME = 'background-location-task';
    const hasStarted = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
    if (!hasStarted) {
      await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 30000,
        distanceInterval: 100,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'ColdChains Tracking',
          notificationBody: 'Monitoring weather risks along your route.',
        },
      });
    }
  }, []);

  useEffect(() => {
    let locationSubscription: Location.LocationSubscription | undefined;
    let weatherInterval: ReturnType<typeof setInterval> | undefined;

    const initializeScreen = async () => {
      if (hasInitializedRef.current) {
        return;
      }

      hasInitializedRef.current = true;

      // Ensure we have username from service if not passed in props
      const effectiveUsername = username || await authService.getUsername();
      if (!effectiveUsername) {
          console.error('[RouteMapScreen] No username found, cannot initialize.');
          setLoading(false);
          return;
      }

      console.log('[DEBUG_LOG] initializeScreen starting');
      const mReq = await fetchMapData('initial_load');
      if (mReq) {
        await fetchRouteWeather(mReq, 'initial_load');
      }
      setLoading(false);
      await startBackgroundLocation();

      const location = await Location.getCurrentPositionAsync({});
      locationRef.current = location;

      await weatherService.updateLocation(
          username,
          location.coords.latitude,
          location.coords.longitude,
          routeId
      );

      await updateWeatherAtLocation(
          location.coords.latitude,
          location.coords.longitude,
          'initial_load'
      );

      locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: APP_CONFIG.gpsUpdateIntervalMs,
            distanceInterval: APP_CONFIG.gpsDistanceIntervalMeters,
          },
          (newLocation) => {
            locationRef.current = newLocation;

            const now = Date.now();
            // Throttle location updates to backend: at most every gpsUpdateIntervalMs
            if (now - lastLocationUpdateRef.current >= APP_CONFIG.gpsUpdateIntervalMs - 1000) {
              lastLocationUpdateRef.current = now;
              void weatherService.updateLocation(
                  username,
                  newLocation.coords.latitude,
                  newLocation.coords.longitude,
                  routeId
              );
            }
          }
      );
    };

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        const now = Date.now();
        // Only refresh on foreground if it's been more than 30s
        if (now - lastRouteFetchRef.current > 30000) {
          lastRouteFetchRef.current = now;
          void fetchRouteWeather(undefined, 'app_foreground');
        }

        const latestLocation = locationRef.current;
        if (latestLocation && now - lastCurrentWeatherFetchRef.current > 30000) {
          void updateWeatherAtLocation(
              latestLocation.coords.latitude,
              latestLocation.coords.longitude,
              'app_foreground'
          );
        }
      }
    });

    void initializeScreen();

    return () => {
      appStateSubscription.remove();

      if (locationSubscription) {
        locationSubscription.remove();
      }

      if (weatherInterval) {
        clearInterval(weatherInterval);
      }

      hasInitializedRef.current = false;
      locationRef.current = null;
      void AsyncStorage.removeItem('active_route_id');
    };
  }, [fetchMapData, fetchRouteWeather, startBackgroundLocation, updateWeatherAtLocation, username, routeId]);

  const lastFitRouteId = useRef<number | null>(null);

  useEffect(() => {
    if (mapRef.current && mapData?.geometry && mapData.geometry.length > 0) {
      if (lastFitRouteId.current === routeId) {
        console.log('[DEBUG_LOG] Skipping fitToCoordinates - already fit for this route');
        return;
      }
      console.log('[DEBUG_LOG] fitToCoordinates running for route:', routeId);
      lastFitRouteId.current = routeId;
      mapRef.current.fitToCoordinates(
          mapData.geometry.map((p) => ({
            latitude: p.lat,
            longitude: p.lng,
          })),
          {
            edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
            animated: true,
          }
      );
    }
  }, [mapData]);

  const initialRegion =
      mapData?.geometry && mapData.geometry.length > 0
          ? {
            latitude: mapData.geometry[0].lat,
            longitude: mapData.geometry[0].lng,
            latitudeDelta: 0.5,
            longitudeDelta: 0.5,
          }
          : undefined;

  const renderedRoutePolylines = useMemo(() => {
    if (!mapData?.geometry || mapData.geometry.length === 0) {
      return null;
    }

    if (weatherPoints.length > 0) {
      const polylines: React.JSX.Element[] = [];

      // Add head segment: from first geometry point to first weather point
      const firstWp = weatherPoints[0];
      const headGeometry = mapData.geometry
        .filter((p) => {
          const pOrder = (p as any).order ?? (p as any).point_order;
          return pOrder < firstWp.order;
        })
        .map((p) => ({ latitude: p.lat, longitude: p.lng }));

      if (headGeometry.length > 0) {
        // Must include the first weather point to connect
        headGeometry.push({ latitude: firstWp.lat, longitude: firstWp.lng });
        polylines.push(
          <Polyline
            key="segment-head"
            coordinates={headGeometry}
            strokeColor={getDriverRiskColor(firstWp.riskLevel)}
            strokeWidth={6}
          />
        );
      }

      // Add middle segments between weather points
      weatherPoints.slice(0, -1).forEach((wp, i) => {
        const nextWp = weatherPoints[i + 1];

        const segmentGeometry = mapData.geometry
          .filter((p) => {
            const pOrder = (p as any).order ?? (p as any).point_order;
            return pOrder >= wp.order && pOrder <= nextWp.order;
          })
          .map((p) => ({ latitude: p.lat, longitude: p.lng }));

        const finalCoords =
          segmentGeometry.length >= 2
            ? segmentGeometry
            : [
                { latitude: wp.lat, longitude: wp.lng },
                { latitude: nextWp.lat, longitude: nextWp.lng },
              ];

        polylines.push(
          <Polyline
            key={`segment-${wp.order}-${nextWp.order}`}
            coordinates={finalCoords}
            strokeColor={getDriverRiskColor(wp.riskLevel)}
            strokeWidth={6}
          />
        );
      });

      // Add tail segment: from last weather point to end of geometry
      const lastWp = weatherPoints[weatherPoints.length - 1];
      const tailGeometry = mapData.geometry
        .filter((p) => {
          const pOrder = (p as any).order ?? (p as any).point_order;
          return pOrder > lastWp.order;
        })
        .map((p) => ({ latitude: p.lat, longitude: p.lng }));

      if (tailGeometry.length > 0) {
        // Must include the last weather point to connect
        const finalTail = [
          { latitude: lastWp.lat, longitude: lastWp.lng },
          ...tailGeometry,
        ];
        polylines.push(
          <Polyline
            key="segment-tail"
            coordinates={finalTail}
            strokeColor={getDriverRiskColor(lastWp.riskLevel)}
            strokeWidth={6}
          />
        );
      }

      return polylines;
    }

    // Default fallback if no weather points
    return (
      <Polyline
        coordinates={mapData.geometry.map((p) => ({
          latitude: p.lat,
          longitude: p.lng,
        }))}
        strokeColor={colors.primary}
        strokeWidth={6}
      />
    );
  }, [weatherPoints, mapData?.geometry, colors.primary]);

  useEffect(() => {
    // Location update prioritization
    const interval = setInterval(() => {
      const latestLocation = locationRef.current;
      const now = Date.now();
      if (latestLocation && now - lastCurrentWeatherFetchRef.current >= CURRENT_WEATHER_REFRESH_MS - 1000) {
        void updateWeatherAtLocation(
          latestLocation.coords.latitude,
          latestLocation.coords.longitude,
          'timer_refresh'
        );
      }
    }, 10000); // Check every 10s

    return () => clearInterval(interval);
  }, [updateWeatherAtLocation]);

  useEffect(() => {
    // Full route scan refresh (less frequent)
    const interval = setInterval(() => {
      const now = Date.now();
      if (now - lastRouteFetchRef.current >= ROUTE_WEATHER_REFRESH_MS - 1000) {
        lastRouteFetchRef.current = now;
        void fetchRouteWeather(undefined, 'timer_refresh');
      }
    }, 30000); // Check every 30s

    return () => clearInterval(interval);
  }, [fetchRouteWeather]);

  if (loading) {
    return (
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={{ marginTop: 10, color: colors.textSecondary }}>
            Initializing route map...
          </Text>
        </View>
    );
  }

  return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

        <View style={styles.mapContainer}>
          <MapView
              ref={mapRef}
              style={styles.map}
              provider={PROVIDER_DEFAULT}
              initialRegion={initialRegion}
              showsUserLocation
              userInterfaceStyle={isDarkMode ? 'dark' : 'light'}
          >
            {/* Render route segments colored by risk */}
            {renderedRoutePolylines}

            {mapData?.stops.map((stop, index) => {
              const markerColor = '#2c3e50';

              // Find nearest weather point to show in callout
              const nearestWeather = weatherPoints.length > 0
                ? weatherPoints.reduce((prev, curr) => {
                    const prevDist = Math.sqrt(Math.pow(prev.lat - stop.lat, 2) + Math.pow(prev.lng - stop.lng, 2));
                    const currDist = Math.sqrt(Math.pow(curr.lat - stop.lat, 2) + Math.pow(curr.lng - stop.lng, 2));
                    return currDist < prevDist ? curr : prev;
                  })
                : null;

              return (
                <Marker
                    key={`stop-${stop.order}`}
                    coordinate={{ latitude: stop.lat, longitude: stop.lng }}
                    title={stop.name}
                    description={stop.address}
                >
                  <View style={[styles.stopMarker, { backgroundColor: markerColor }]}>
                    <Text style={styles.stopMarkerText}>{stop.order}</Text>
                  </View>
                  <Callout>
                    <View style={styles.calloutContainer}>
                      <Text style={[styles.calloutTitle, { color: 'blue' }]}>{stop.name}</Text>
                      {!!stop.address && (
                          <Text style={[styles.calloutText, { color: 'black' }]}>{stop.address}</Text>
                      )}
                      <Text style={[styles.calloutText, { color: 'black' }]}>
                        Lat: {stop.lat.toFixed(4)} | Lng: {stop.lng.toFixed(4)}
                      </Text>

                      {nearestWeather && (
                        <View style={{ marginTop: 4, borderTopWidth: 0.5, borderTopColor: isDarkMode ? '#555' : '#bbb', paddingTop: 4 }}>
                          <Text style={[styles.calloutWeatherLabel, { color: 'blue' }]}>Local Conditions</Text>
                          <Text style={[styles.calloutWeatherText, { color: 'black' }]}>
                            Conditions: {nearestWeather.conditionSummary || 'Clear'}
                          </Text>
                          <Text style={[styles.calloutWeatherText, { color: 'black' }]}>
                            External Temp: {nearestWeather.tempF.toFixed(1)}°F
                          </Text>
                          <Text style={[styles.calloutWeatherText, { color: 'black' }]}>
                            UV Index: {nearestWeather.uvSummary || 'Low'}
                          </Text>
                          <Text style={[styles.calloutWeatherText, { color: 'black' }]}>
                            Wind Speed: {nearestWeather.windSpeed ? `${nearestWeather.windSpeed} mph` : 'N/A'}
                          </Text>
                        </View>
                      )}
                    </View>
                  </Callout>
                </Marker>
              );
            })}
          </MapView>
        </View>

        <View style={styles.overlay}>
          <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={[styles.routeLabel, { color: colors.textSecondary }]}>Route Active</Text>
                <Text style={[styles.routeId, { color: colors.secondary }]}>#{routeId}</Text>
              </View>

              {currentWeather?.lastUpdatedUtc && (
                  <View style={[styles.statusChip, { backgroundColor: isDarkMode ? '#1a365d' : '#e6f7ff' }]}>
                    <View style={[styles.statusDot, { backgroundColor: colors.primary }]} />
                    <Text style={[styles.statusText, { color: colors.primary }]}>Live</Text>
                  </View>
              )}
            </View>

            <View style={styles.weatherRow}>
              {currentWeather ? (
                  <>
                    <View style={styles.tempCol}>
                      <Text style={[styles.tempText, { color: colors.secondary }]}>
                        {currentWeather.temperatureF.toFixed(0)}°F
                      </Text>
                      <Text style={[styles.conditionText, { color: colors.textSecondary }]}>{currentWeather.condition}</Text>
                    </View>

                    <View style={styles.detailsCol}>
                      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
                        UV Index:{' '}
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {currentWeather.uvIndex || 'Normal'}
                        </Text>
                      </Text>
                      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
                        Wind:{' '}
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {currentWeather.wind || '5 mph'}
                        </Text>
                      </Text>
                    </View>
                  </>
              ) : (
                  <ActivityIndicator color={colors.primary} />
              )}
            </View>

            {currentWeather?.alerts && currentWeather.alerts.length > 0 && (
                <View style={[styles.alertBox, { backgroundColor: isDarkMode ? '#442726' : '#fff1f0', borderColor: isDarkMode ? colors.danger : '#ffa39e' }]}>
                  <Text style={[styles.alertText, { color: isDarkMode ? '#ff9b90' : colors.danger }]}>⚠️ {currentWeather.alerts[0]}</Text>
                </View>
            )}

            <TouchableOpacity
                style={[styles.refreshButton, { backgroundColor: isDarkMode ? '#2c3e50' : '#34495e' }]}
                onPress={() => {
                  void fetchRouteWeather(undefined, 'manual_refresh');

                  const latestLocation = locationRef.current;
                  if (latestLocation) {
                    void updateWeatherAtLocation(
                        latestLocation.coords.latitude,
                        latestLocation.coords.longitude,
                        'manual_refresh'
                    );
                  }
                }}
            >
              <Text style={styles.refreshButtonText}>Refresh Route Weather</Text>
            </TouchableOpacity>
            <TouchableOpacity
                style={[styles.refreshButton, { backgroundColor: colors.primary, marginTop: 10 }]}
                onPress={() => {
                  void openRouteInMaps();
                }}
            >
              <Text style={styles.refreshButtonText}>Navigate Route</Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
            style={[styles.backButton, { backgroundColor: isDarkMode ? 'rgba(30, 30, 30, 0.9)' : 'rgba(255, 255, 255, 0.9)' }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
        >
          <Text style={[styles.backButtonText, { color: colors.secondary }]}>← Exit Route</Text>
        </TouchableOpacity>
      </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  map: {
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  },
  overlay: {
    position: 'absolute',
    bottom: 30,
    left: THEME.spacing.md,
    right: THEME.spacing.md,
  },
  infoCard: {
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: THEME.spacing.md,
  },
  routeLabel: {
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  routeId: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  weatherRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: THEME.spacing.md,
  },
  tempCol: {
    flex: 1,
  },
  tempText: {
    fontSize: 36,
    fontWeight: 'bold',
  },
  conditionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  detailsCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  detailLabel: {
    fontSize: 12,
    marginBottom: 2,
  },
  detailValue: {
    fontWeight: '600',
  },
  alertBox: {
    padding: 10,
    borderRadius: THEME.radius.md,
    marginBottom: THEME.spacing.md,
    borderWidth: 1,
  },
  alertText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  refreshButton: {
    padding: 12,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
  },
  refreshButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    left: THEME.spacing.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  backButtonText: {
    fontWeight: 'bold',
    fontSize: 14,
  },
  stopMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  stopMarkerText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  calloutContainer: {
    minWidth: 180,
    maxWidth: 240,
    paddingVertical: 4,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  calloutText: {
    fontSize: 12,
    marginBottom: 2,
  },
  calloutWeatherLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 8,
    marginBottom: 4,
  },
  calloutWeatherText: {
    fontSize: 11,
    marginTop: 1,
  },
});

export default RouteMapScreen;