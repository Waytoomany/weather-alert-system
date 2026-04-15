package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.dto.WeatherPointDto;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.UserRepository;
import com.spr26.weatheralert.service.WeatherService;
import com.spr26.weatheralert.util.NumberUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api/driver")
public class DriverWeatherController {

    private final JdbcTemplate jdbc;
    private final UserRepository userRepository;
    private final WeatherService weatherService;

    private static final int MAX_SAMPLED_POINTS = 18;
    private static final long ROUTE_WEATHER_TTL_MS = 15 * 60 * 1000L;
    private static final long CURRENT_WEATHER_TTL_MS = 5 * 60 * 1000L;

    private final ConcurrentMap<String, CachedRouteWeather> routeWeatherCache = new ConcurrentHashMap<>();
    private final ConcurrentMap<String, CachedCurrentWeather> currentWeatherCache = new ConcurrentHashMap<>();

    private record CachedRouteWeather(long cachedAtMs, List<WeatherPointDto> points) {}
    private record CachedCurrentWeather(long cachedAtMs, WeatherService.WeatherNow weather) {}

    public DriverWeatherController(JdbcTemplate jdbc, UserRepository userRepository, WeatherService weatherService) {
        this.jdbc = jdbc;
        this.userRepository = userRepository;
        this.weatherService = weatherService;
    }

    @GetMapping("/route-weather")
    public ResponseEntity<?> routeWeather(
            @RequestParam String username,
            @RequestParam long routeId,
            @RequestParam(defaultValue = "10") int stride,
            @RequestParam(defaultValue = "false") boolean persist
    ) {
        long startTime = System.currentTimeMillis();
        System.out.println("[DEBUG_LOG] routeWeather called: username=" + username + ", routeId=" + routeId + ", stride=" + stride);

        if (username == null || username.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Missing username"));
        }
        if (stride < 1) stride = 1;

        User u = userRepository.findByUsername(username).orElse(null);
        if (u == null) {
            System.err.println("[ERROR_LOG] routeWeather: User not found: " + username);
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }
        if (!"driver".equalsIgnoreCase(u.getRole()) && !"coordinator".equalsIgnoreCase(u.getRole())) {
            System.err.println("[ERROR_LOG] routeWeather: Unauthorized role: " + u.getRole());
            return ResponseEntity.status(403).body(Map.of("ok", false, "message", "Unauthorized role"));
        }

        Long versionId;
        try {
            if ("driver".equalsIgnoreCase(u.getRole())) {
                versionId = jdbc.query(
                        "SELECT active_version_id FROM routes WHERE route_id = ? AND assigned_driver_id = ?",
                        rs -> rs.next() ? rs.getLong(1) : null,
                        routeId, u.getUserId()
                );
            } else {
                versionId = jdbc.query(
                        "SELECT active_version_id FROM routes WHERE route_id = ?",
                        rs -> rs.next() ? rs.getLong(1) : null,
                        routeId
                );
            }
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] routeWeather: DB error finding versionId: " + e.getMessage());
            return ResponseEntity.status(500).body(Map.of("ok", false, "message", "Database error: " + e.getMessage()));
        }

        if (versionId == null || versionId == 0) {
            System.err.println("[ERROR_LOG] routeWeather: No active version for routeId=" + routeId);
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "Route not found or no active version"));
        }

        // Load geometry points
        List<Map<String, Object>> points;
        try {
            points = jdbc.queryForList("""
                SELECT point_order, lat, lng
                FROM route_geometry_points
                WHERE version_id = ?
                ORDER BY point_order ASC
                """, versionId);

            // If no geometry points, fall back to stops
            if (points.isEmpty()) {
                points = jdbc.queryForList("""
                    SELECT stop_order AS point_order, lat, lng
                    FROM route_stops
                    WHERE version_id = ?
                    ORDER BY stop_order ASC
                    """, versionId);
            }
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] routeWeather: DB error loading points: " + e.getMessage());
            return ResponseEntity.status(500).body(Map.of("ok", false, "message", "Database error loading points: " + e.getMessage()));
        }

        if (points.isEmpty()) {
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "routeId", routeId,
                    "versionId", versionId,
                    "points", List.of(),
                    "message", "No geometry points or stops found for this route"
            ));
        }

        int effectiveStride = Math.max(stride, (int) Math.ceil((double) points.size() / MAX_SAMPLED_POINTS));
        String cacheKey = routeId + ":" + versionId + ":" + effectiveStride;
        CachedRouteWeather cachedRouteWeather = routeWeatherCache.get(cacheKey);
        long nowMs = System.currentTimeMillis();

        if (!persist && cachedRouteWeather != null && nowMs - cachedRouteWeather.cachedAtMs() < ROUTE_WEATHER_TTL_MS) {
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "routeId", routeId,
                    "versionId", versionId,
                    "stride", effectiveStride,
                    "persisted", false,
                    "cached", true,
                    "points", cachedRouteWeather.points()
            ));
        }

        List<WeatherPointDto> out = new ArrayList<>();
        List<Double> lats = new ArrayList<>();
        List<Double> lngs = new ArrayList<>();
        List<Map<String, Object>> sampledPoints = new ArrayList<>();

        for (int i = 0; i < points.size(); i += effectiveStride) {
            Map<String, Object> p = points.get(i);
            sampledPoints.add(p);
            lats.add(NumberUtils.toDouble(p.get("lat")));
            lngs.add(NumberUtils.toDouble(p.get("lng")));
        }

        // Fetch weather
        List<WeatherService.WeatherNow> weatherBatch;
        try {
            weatherBatch = weatherService.getBatch(lats, lngs);
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] routeWeather: Weather fetch failed: " + e.getMessage());
            return ResponseEntity.status(500).body(Map.of("ok", false, "message", "Weather service error: " + e.getMessage()));
        }

        for (int i = 0; i < sampledPoints.size(); i++) {
            Map<String, Object> p = sampledPoints.get(i);
            WeatherService.WeatherNow now = i < weatherBatch.size() ? weatherBatch.get(i) : null;

            if (now == null) continue;

            int order = ((Number) p.get("point_order")).intValue();
            double lat = lats.get(i);
            double lng = lngs.get(i);

            String risk = weatherService.riskLevel(now.tempF(), now.precipitationMm(), now.weatherCode());
            String summary = weatherService.summary(now.weatherCode(), now.precipitationMm(), now.tempF(), now.windSpeed());
            String uvSummary = weatherService.uvSummary(now.uvIndex());

            Instant observedAt = now.observedAt();
            String refreshedAt = Instant.now().toString();

            out.add(new WeatherPointDto(
                    order,
                    lat,
                    lng,
                    NumberUtils.round1(now.tempF()),
                    NumberUtils.round1(now.precipitationMm()),
                    NumberUtils.round1(now.windSpeed()),
                    now.weatherCode(),
                    summary,
                    uvSummary,
                    risk,
                    observedAt.toString(),
                    refreshedAt
            ));

            if (persist) {
                try {
                    jdbc.update("""
                        INSERT INTO weather_segment_risk
                        (route_id, segment_order, observed_at, temp_f, precipitation, condition_summary, risk_level, source_system)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        routeId,
                        order,
                        Timestamp.from(observedAt),
                        now.tempF(),
                        (now.precipitationMm() > 0 ? "precip" : null),
                        summary,
                        risk,
                        "open-meteo"
                    );
                } catch (Exception e) {
                    System.err.println("[ERROR_LOG] routeWeather: DB error persisting risk: " + e.getMessage());
                }
            }
        }

        routeWeatherCache.put(cacheKey, new CachedRouteWeather(System.currentTimeMillis(), List.copyOf(out)));

        long endTime = System.currentTimeMillis();
        System.out.println("[DEBUG_LOG] routeWeather completed in " + (endTime - startTime) + "ms. Points returned: " + out.size());

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "routeId", routeId,
                "versionId", versionId,
                "stride", effectiveStride,
                "persisted", persist,
                "cached", false,
                "points", out
        ));
    }

    @GetMapping("/current-weather")
    public ResponseEntity<?> currentWeather(
            @RequestParam double lat,
            @RequestParam double lon
    ) {
        long startTime = System.currentTimeMillis();
        System.out.println("[DEBUG_LOG] currentWeather called: lat=" + lat + ", lon=" + lon);
        try {
            String cacheKey = NumberUtils.roundCoord(lat) + ":" + NumberUtils.roundCoord(lon);
            CachedCurrentWeather cachedCurrentWeather = currentWeatherCache.get(cacheKey);
            long nowMs = System.currentTimeMillis();

            WeatherService.WeatherNow now;
            boolean cached;
            if (cachedCurrentWeather != null && nowMs - cachedCurrentWeather.cachedAtMs() < CURRENT_WEATHER_TTL_MS) {
                now = cachedCurrentWeather.weather();
                cached = true;
            } else {
                now = weatherService.getCurrent(lat, lon);
                currentWeatherCache.put(cacheKey, new CachedCurrentWeather(System.currentTimeMillis(), now));
                cached = false;
            }

            String summary = weatherService.summary(now.weatherCode(), now.precipitationMm(), now.tempF(), now.windSpeed());
            String risk = weatherService.riskLevel(now.tempF(), now.precipitationMm(), now.weatherCode());

            Map<String, Object> response = Map.of(
                    "temperatureF", NumberUtils.round1(now.tempF()),
                    "condition", summary,
                    "wind", NumberUtils.round1(now.windSpeed()),
                    "uvIndex", now.uvIndex(),
                    "heatAdvisory", "R".equals(risk) ? "Extreme Heat Warning" : "Y".equals(risk) ? "Heat Advisory" : "None",
                    "lastUpdatedUtc", now.observedAt().toString(),
                    "source", "Open-Meteo",
                    "cached", cached,
                    "ok", true
            );

            long endTime = System.currentTimeMillis();
            System.out.println("[DEBUG_LOG] currentWeather completed in " + (endTime - startTime) + "ms");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] currentWeather failed for " + lat + "," + lon + ": " + e.getMessage());
            return ResponseEntity.status(500).body(Map.of(
                    "ok", false,
                    "message", "Error fetching weather: " + e.getMessage()
            ));
        }
    }

}