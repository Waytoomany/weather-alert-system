import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { weatherService } from '../services/weatherService';
import { notificationService } from '../services/notificationService';
import { Route } from '../types';
import { useTheme } from '../context/ThemeContext';
import { getRiskColor, getRiskLevel, THEME } from '../config';

const DashboardScreen = ({ navigation, username, onLogout }: any) => {
  const { colors, isDarkMode } = useTheme();
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const updateRoutesWeather = useCallback(async (currentRoutes: any[]) => {
    // Collect coordinates we need weather for, and deduplicate them using normalized values
    const coordMap = new Map<string, { lat: number, lng: number, routeIds: number[] }>();
    
    // Only update the first 10 routes to avoid over-fetching
    const routesToUpdate = currentRoutes.slice(0, 10);
    
    for (const route of routesToUpdate) {
      if (route.lat && route.lng) {
        const nLat = Math.round(route.lat * 1000) / 1000;
        const nLng = Math.round(route.lng * 1000) / 1000;
        const key = `${nLat}_${nLng}`;
        
        if (coordMap.has(key)) {
          coordMap.get(key)!.routeIds.push(route.id);
        } else {
          coordMap.set(key, { lat: route.lat, lng: route.lng, routeIds: [route.id] });
        }
      }
    }

    // Now fetch weather for each unique location (weatherService will handle further deduplication)
    for (const [key, info] of coordMap.entries()) {
      try {
        const freshWeather = await weatherService.getCurrentWeather(info.lat, info.lng);
        if (freshWeather && freshWeather.temperatureF !== undefined) {
          setRoutes(prev => prev.map(r => 
            info.routeIds.includes(r.id) ? { ...r, currentTemp: freshWeather.temperatureF } : r
          ));
        }
      } catch (e) {
        console.warn(`Failed to update fresh weather for location ${key}`, e);
      }
    }
  }, []);

  const lastFetchTime = useRef<number>(0);

  const fetchRoutes = useCallback(async (isInitialLoad = false) => {
    // Throttle fetches: if called within 30s, don't re-fetch unless it's initial load or refreshing
    const now = Date.now();
    if (!isInitialLoad && !refreshing && now - lastFetchTime.current < 30000) {
      console.log('[DashboardScreen] Throttling fetchRoutes, too soon.');
      return;
    }
    lastFetchTime.current = now;

    try {
      const data = await weatherService.getDriverRoutes(username);

      const normalizedRoutes = Array.isArray(data)
          ? data.map((route: any) => {
            const routeId = route.id ?? route.routeId ?? route.route_id;

            return {
              ...route,
              id: routeId,
              origin: route.origin ?? route.startName ?? route.start ?? route.from ?? 'Unknown Origin',
              destination: route.destination ?? route.endName ?? route.end ?? route.to ?? 'Unknown Destination',
              currentTemp:
                  route.currentTemp ??
                  route.tempF ??
                  route.routeTemp ??
                  route.temperature ??
                  route.avgTemp ??
                  null,
              status: route.status ?? 'Unknown',
              title: route.title ?? route.name ?? null,
              lat: route.lat,
              lng: route.lng,
            };
          })
          : [];

      setRoutes(prevRoutes =>
          normalizedRoutes.map((route: any) => {
            const existingRoute = !isInitialLoad
                ? prevRoutes.find(r => r.id === route.id)
                : null;

            return {
              ...route,
              currentTemp: existingRoute?.currentTemp ?? route.currentTemp,
            };
          })
      );

      setErrorMessage('');
      setLastUpdated(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );

      // AFTER loading initial data, try to fetch fresh weather for each active or displayed route
      // so it's not showing 92 for everything if that's old data.
      void updateRoutesWeather(normalizedRoutes);
    } catch (error) {
      console.error('Error fetching routes:', error);
      setErrorMessage('Could not refresh route data. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [username, updateRoutesWeather]);

  useEffect(() => {
    void fetchRoutes(true);
  }, [fetchRoutes]);

  useFocusEffect(
      useCallback(() => {
        void fetchRoutes(false);
      }, [fetchRoutes])
  );

  const onRefresh = () => {
    setRefreshing(true);
    void fetchRoutes(false);
  };

  const activeRouteCount = useMemo(
      () => routes.filter((route: any) => String(route.status || '').toLowerCase() === 'active').length,
      [routes]
  );

  const pendingRouteCount = useMemo(
      () => routes.filter((route: any) => String(route.status || '').toLowerCase() !== 'active').length,
      [routes]
  );

  const hottestRoute = useMemo(() => {
    const withTemps = routes.filter((route: any) => {
      const rawTemp =
          route.currentTemp ?? route.tempF ?? route.routeTemp ?? route.temperature ?? route.avgTemp;
      const parsedTemp =
          rawTemp === null || rawTemp === undefined || rawTemp === ''
              ? undefined
              : Number(rawTemp);
      return Number.isFinite(parsedTemp);
    }) as any[];

    if (withTemps.length === 0) return null;

    return withTemps.reduce((max, current) => {
      const maxRawTemp = max.currentTemp ?? max.tempF ?? max.routeTemp ?? max.temperature ?? max.avgTemp;
      const currentRawTemp = current.currentTemp ?? current.tempF ?? current.routeTemp ?? current.temperature ?? current.avgTemp;
      const maxTemp = Number(maxRawTemp);
      const currentTemp = Number(currentRawTemp);
      return currentTemp > maxTemp ? current : max;
    });
  }, [routes]);

  const renderRouteItem = ({ item, index }: { item: Route & any, index: number }) => {
    const routeId = item.id ?? item.routeId ?? item.route_id;
    const origin = item.origin ?? item.startName ?? item.start ?? item.from ?? 'Unknown Origin';
    const destination = item.destination ?? item.endName ?? item.end ?? item.to ?? 'Unknown Destination';
    const routeTitle = item.title ?? item.name ?? null;

    const rawTemp =
        item.currentTemp ?? item.tempF ?? item.routeTemp ?? item.temperature ?? item.avgTemp;

    const parsedTemp =
        rawTemp === null || rawTemp === undefined || rawTemp === ''
            ? undefined
            : Number(rawTemp);

    const temp = Number.isFinite(parsedTemp) ? parsedTemp : undefined;

    const risk = temp !== undefined ? getRiskLevel(temp) : 'unknown';
    const riskColor = getRiskColor(risk);
    const isActive = String(item.status || '').toLowerCase() === 'active';

    return (
        <TouchableOpacity
            style={[styles.routeCard, { backgroundColor: colors.surface }]}
            onPress={() => navigation.navigate('RouteMap', { routeId })}
            activeOpacity={0.8}
        >
          <View style={styles.routeTopRow}>
            <View style={styles.routeTopLeft}>
              <Text style={[styles.routeNumber, { color: colors.primary }]}>Route #{index + 1}</Text>
              {!!routeTitle && (
                  <Text style={[styles.routeTitle, { color: colors.secondary }]} numberOfLines={1}>
                    {routeTitle}
                  </Text>
              )}
            </View>

            <View
                style={[
                  styles.statusPill,
                  isActive ? { backgroundColor: isDarkMode ? '#1a365d' : '#e6f7ff' } : { backgroundColor: isDarkMode ? '#2d3748' : '#f2f4f7' },
                ]}
            >
              <Text
                  style={[
                    styles.statusPillText,
                    isActive ? { color: colors.primary } : { color: colors.textSecondary },
                  ]}
              >
                {item.status || 'Unknown'}
              </Text>
            </View>
          </View>

          <View style={styles.routeMiddleRow}>
            <View style={styles.routeLineCol}>
              <View style={[styles.originDot, { backgroundColor: isDarkMode ? '#718096' : '#94a3b8' }]} />
              <View style={[styles.routeLine, { backgroundColor: isDarkMode ? '#2d3748' : '#dbe2ea' }]} />
              <View style={[styles.destDot, { backgroundColor: colors.primary }]} />
            </View>

            <View style={styles.routeLocationCol}>
              <View style={styles.locationBlock}>
                <Text style={[styles.locationSmallLabel, { color: colors.textSecondary }]}>ORIGIN</Text>
                <Text style={[styles.locationMainText, { color: colors.text }]} numberOfLines={1}>
                  {origin}
                </Text>
              </View>

              <View style={styles.locationBlock}>
                <Text style={[styles.locationSmallLabel, { color: colors.textSecondary }]}>DESTINATION</Text>
                <Text style={[styles.locationMainText, { color: colors.text }]} numberOfLines={1}>
                  {destination}
                </Text>
              </View>
            </View>

            <View style={[styles.routeTempCol, { borderLeftColor: colors.border }]}>
              {temp !== undefined ? (
                  <>
                    <Text style={[styles.routeTempValue, { color: riskColor }]}>
                      {Math.round(temp)}°
                    </Text>
                    <Text style={[styles.routeTempUnit, { color: colors.textSecondary }]}>F</Text>
                    <View style={[styles.riskBadge, { backgroundColor: riskColor }]}>
                      <Text style={styles.riskBadgeText}>{String(risk).toUpperCase()}</Text>
                    </View>
                  </>
              ) : (
                  <>
                    <Text style={[styles.routeTempMissing, { color: colors.textSecondary }]}>--</Text>
                    <Text style={[styles.routeTempPending, { color: colors.textSecondary }]}>Pending</Text>
                  </>
              )}
            </View>
          </View>

          <View style={[styles.routeBottomRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.openRouteText, { color: colors.primary }]}>Open live route map</Text>
            <Text style={[styles.openRouteArrow, { color: colors.primary }]}>›</Text>
          </View>
        </TouchableOpacity>
    );
  };

  return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <Text style={[styles.appTitle, { color: colors.secondary }]}>ColdChains</Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>Driver Dashboard</Text>
          </View>

          <View style={styles.topBarRight}>
            <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: colors.surface }]}
                onPress={onRefresh}
                activeOpacity={0.8}
            >
              <Text style={[styles.iconButtonText, { color: colors.secondary }]}>↻</Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: colors.surface }]}
                onPress={() => navigation.navigate('Settings')}
                activeOpacity={0.8}
            >
              <Text style={[styles.iconButtonText, { color: colors.secondary }]}>⚙</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.heroCard, { backgroundColor: colors.surface }]}>
          <View style={styles.heroHeader}>
            <View>
              <Text style={[styles.heroGreeting, { color: colors.textSecondary }]}>Welcome back</Text>
              <Text style={[styles.heroUsername, { color: colors.secondary }]}>{username}</Text>
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={[styles.statCard, { backgroundColor: isDarkMode ? '#2d3748' : '#f8fafc' }]}>
              <Text style={[styles.statValue, { color: colors.primary }]}>{routes.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Assigned</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: isDarkMode ? '#2d3748' : '#f8fafc' }]}>
              <Text style={[styles.statValue, { color: colors.primary }]}>{activeRouteCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Active</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: isDarkMode ? '#2d3748' : '#f8fafc' }]}>
              <Text style={[styles.statValue, { color: colors.primary }]}>{pendingRouteCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Other</Text>
            </View>
          </View>

          <View style={styles.heroFooter}>
            <Text style={[styles.lastUpdatedText, { color: colors.textSecondary }]}>
              {lastUpdated ? `Updated ${lastUpdated}` : 'Loading latest route data...'}
            </Text>
            {!!errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
          </View>
        </View>

        <View style={styles.quickActionsRow}>
          <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface }]}
              onPress={onRefresh}
              activeOpacity={0.8}
          >
            <Text style={styles.quickActionIcon}>↻</Text>
            <Text style={[styles.quickActionText, { color: colors.secondary }]}>Refresh</Text>
          </TouchableOpacity>

          <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface }]}
              onPress={() => {
                const firstRoute: any = routes[0];
                if (firstRoute) {
                  const routeId = firstRoute.id ?? firstRoute.routeId ?? firstRoute.route_id;
                  navigation.navigate('RouteMap', { routeId });
                }
              }}
              activeOpacity={0.8}
          >
            <Text style={styles.quickActionIcon}>🗺</Text>
            <Text style={[styles.quickActionText, { color: colors.secondary }]}>Open Route</Text>
          </TouchableOpacity>

          <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface }]}
              onPress={() => navigation.navigate('Settings')}
              activeOpacity={0.8}
          >
            <Text style={styles.quickActionIcon}>⚙</Text>
            <Text style={[styles.quickActionText, { color: colors.secondary }]}>Settings</Text>
          </TouchableOpacity>

          <TouchableOpacity
              style={[styles.quickActionButton, { backgroundColor: colors.surface }]}
              onPress={async () => {
                await notificationService.sendWeatherAlertTest('Y');
                setTimeout(() => notificationService.sendWeatherAlertTest('O'), 2000);
                setTimeout(() => notificationService.sendWeatherAlertTest('R'), 4000);
              }}
              activeOpacity={0.8}
          >
            <Text style={styles.quickActionIcon}>🔔</Text>
            <Text style={[styles.quickActionText, { color: colors.secondary }]}>Test Alert</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.secondary }]}>Assigned Routes</Text>
            <Text style={[styles.sectionSubtext, { color: colors.textSecondary }]}>
              {activeRouteCount} active route{activeRouteCount === 1 ? '' : 's'}
            </Text>
          </View>

          {hottestRoute ? (
              <View style={[styles.alertChip, { backgroundColor: isDarkMode ? '#2d3748' : '#fff7e6' }]}>
                <Text style={[styles.alertChipText, { color: isDarkMode ? colors.accent : '#ad6800' }]}>
                  Warmest: Route #{routes.findIndex((r: any) => (r.id ?? r.routeId ?? r.route_id) === (hottestRoute.id ?? hottestRoute.routeId ?? hottestRoute.route_id)) + 1}
                </Text>
              </View>
          ) : null}
        </View>

        {loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading your routes...</Text>
            </View>
        ) : (
            <FlatList
                data={routes}
                renderItem={renderRouteItem}
                keyExtractor={(item: any, index) =>
                    String(item.id ?? item.routeId ?? item.route_id ?? index)
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                      refreshing={refreshing}
                      onRefresh={onRefresh}
                      colors={[colors.primary]}
                      tintColor={colors.primary}
                  />
                }
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <View style={[styles.emptyIconWrap, { backgroundColor: isDarkMode ? '#2d3748' : '#eef2f6' }]}>
                      <Text style={styles.emptyIcon}>🚚</Text>
                    </View>
                    <Text style={[styles.emptyTitle, { color: colors.secondary }]}>No routes assigned</Text>
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      You do not have any route assignments right now.
                    </Text>
                    <TouchableOpacity style={[styles.emptyRefreshBtn, { backgroundColor: colors.primary }]} onPress={onRefresh} activeOpacity={0.8}>
                      <Text style={styles.emptyRefreshBtnText}>Refresh</Text>
                    </TouchableOpacity>
                  </View>
                }
            />
        )}
      </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  topBar: {
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.sm,
    paddingBottom: THEME.spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBarLeft: {
    flex: 1,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  appSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  iconButtonText: {
    fontSize: 18,
    fontWeight: '700',
  },

  heroCard: {
    marginHorizontal: THEME.spacing.lg,
    borderRadius: 22,
    padding: THEME.spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 4,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroGreeting: {
    fontSize: 13,
  },
  heroUsername: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  logoutButton: {
    backgroundColor: '#fff1f0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  logoutText: {
    color: THEME.colors.danger,
    fontWeight: '700',
    fontSize: 13,
  },

  heroStatsRow: {
    flexDirection: 'row',
    marginTop: THEME.spacing.lg,
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
  },

  heroFooter: {
    marginTop: THEME.spacing.md,
  },
  lastUpdatedText: {
    fontSize: 12,
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: THEME.colors.danger,
  },

  quickActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: THEME.spacing.lg,
    marginTop: THEME.spacing.md,
    marginBottom: THEME.spacing.sm,
    gap: 10,
  },
  quickActionButton: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  quickActionIcon: {
    fontSize: 18,
    marginBottom: 4,
  },
  quickActionText: {
    fontSize: 12,
    fontWeight: '700',
  },

  sectionHeader: {
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.md,
    paddingBottom: THEME.spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  sectionSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  alertChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  alertChipText: {
    fontSize: 11,
    fontWeight: '700',
  },

  listContent: {
    paddingHorizontal: THEME.spacing.lg,
    paddingBottom: 30,
    paddingTop: 4,
  },

  routeCard: {
    borderRadius: 22,
    padding: THEME.spacing.lg,
    marginBottom: THEME.spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },

  routeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: THEME.spacing.md,
  },
  routeTopLeft: {
    flex: 1,
    paddingRight: 10,
  },
  routeNumber: {
    fontSize: 17,
    fontWeight: '800',
  },
  routeTitle: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
  },

  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  statusPillActive: {
    backgroundColor: '#e6f7ff',
  },
  statusPillInactive: {
    backgroundColor: '#f2f4f7',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  statusPillTextActive: {
    color: THEME.colors.primary,
  },
  statusPillTextInactive: {
    color: THEME.colors.textSecondary,
  },

  routeMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeLineCol: {
    width: 20,
    alignItems: 'center',
    marginRight: 10,
  },
  originDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  routeLine: {
    width: 2,
    flex: 1,
    minHeight: 28,
    marginVertical: 4,
  },
  destDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  routeLocationCol: {
    flex: 1,
    justifyContent: 'space-between',
    minHeight: 74,
  },
  locationBlock: {
    marginBottom: 8,
  },
  locationSmallLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  locationMainText: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '600',
  },

  routeTempCol: {
    width: 78,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    paddingLeft: 10,
    borderLeftWidth: 1,
  },
  routeTempValue: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 30,
  },
  routeTempUnit: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  routeTempMissing: {
    fontSize: 26,
    fontWeight: '800',
  },
  routeTempPending: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },

  riskBadge: {
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  riskBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },

  routeBottomRow: {
    marginTop: THEME.spacing.md,
    paddingTop: THEME.spacing.md,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  openRouteText: {
    fontSize: 13,
    fontWeight: '700',
  },
  openRouteArrow: {
    fontSize: 24,
    lineHeight: 24,
  },

  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: THEME.spacing.md,
    fontSize: 14,
  },

  emptyContainer: {
    alignItems: 'center',
    marginTop: 70,
    paddingHorizontal: 30,
  },
  emptyIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: THEME.spacing.md,
  },
  emptyIcon: {
    fontSize: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  emptyText: {
    marginTop: 8,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyRefreshBtn: {
    marginTop: THEME.spacing.lg,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  emptyRefreshBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
});

export default DashboardScreen;