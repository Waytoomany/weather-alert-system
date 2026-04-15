package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.dto.DeviceTokenRequest;
import com.spr26.weatheralert.dto.LocationRequest;
import com.spr26.weatheralert.model.DriverDevice;
import com.spr26.weatheralert.model.DriverLocationHistory;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.DriverDeviceRepository;
import com.spr26.weatheralert.repository.DriverLocationHistoryRepository;
import com.spr26.weatheralert.repository.UserRepository;
import com.spr26.weatheralert.service.NotificationService;
import com.spr26.weatheralert.util.NumberUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api/driver")
public class DriverLocationController {

    private final DriverLocationHistoryRepository locationHistoryRepository;
    private final DriverDeviceRepository deviceRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final JdbcTemplate jdbc;

    public DriverLocationController(
            DriverLocationHistoryRepository locationHistoryRepository,
            DriverDeviceRepository deviceRepository,
            UserRepository userRepository,
            NotificationService notificationService,
            JdbcTemplate jdbc) {
        this.locationHistoryRepository = locationHistoryRepository;
        this.deviceRepository = deviceRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.jdbc = jdbc;
    }

    @PostMapping("/location")
    public ResponseEntity<?> updateLocation(@RequestBody LocationRequest request) {
        if (request.getUsername() == null || request.getUsername().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Missing username"));
        }

        User u = userRepository.findByUsername(request.getUsername()).orElse(null);
        if (u == null) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        if (!"driver".equalsIgnoreCase(u.getRole())) {
            return ResponseEntity.status(403).body(Map.of("ok", false, "message", "User is not a driver"));
        }

        // Backend-side throttling: don't insert if same driver sent almost identical location very recently
        var lastLoc = locationHistoryRepository.findTopByUserOrderByRecordedAtDesc(u);
        if (lastLoc.isPresent()) {
            DriverLocationHistory prev = lastLoc.get();
            double dist = NumberUtils.getDistance(prev.getLat(), prev.getLng(), request.getLat(), request.getLng());
            long secondsAgo = Instant.now().getEpochSecond() - prev.getRecordedAt().getEpochSecond();
            
            // If less than 10 meters and less than 30 seconds ago, skip insert
            if (dist < 10 && secondsAgo < 30) {
                return ResponseEntity.ok(Map.of("ok", true, "message", "Location update throttled (duplicate)"));
            }
        }

        DriverLocationHistory history = new DriverLocationHistory();
        history.setUser(u);
        history.setRouteId(request.getRouteId());
        history.setLat(request.getLat());
        history.setLng(request.getLng());
        
        if (request.getTimestamp() != null) {
            history.setRecordedAt(Instant.ofEpochMilli(request.getTimestamp()));
        } else {
            history.setRecordedAt(Instant.now());
        }

        locationHistoryRepository.save(history);

        // Check for weather risks nearby and notify if necessary
        if (request.getRouteId() != null) {
            checkNearbyWeatherRisks(u, request.getRouteId(), request.getLat(), request.getLng());
        }

        System.out.println("[DEBUG_LOG] Location updated for driver " + request.getUsername() + 
            ": lat=" + request.getLat() + ", lng=" + request.getLng() + 
            ", routeId=" + request.getRouteId());

        return ResponseEntity.ok(Map.of("ok", true, "message", "Location updated"));
    }

    @PostMapping("/device-token")
    public ResponseEntity<?> registerDeviceToken(@RequestBody DeviceTokenRequest request) {
        if (request.getUsername() == null || request.getUsername().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Missing username"));
        }
        if (request.getPushToken() == null || request.getPushToken().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Missing push token"));
        }

        User u = userRepository.findByUsername(request.getUsername()).orElse(null);
        if (u == null) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        DriverDevice device = deviceRepository.findByUserAndPushToken(u, request.getPushToken()).orElse(new DriverDevice());
        device.setUser(u);
        device.setPushToken(request.getPushToken());
        device.setDeviceType(request.getPlatform());
        device.setUpdatedAt(Instant.now());

        deviceRepository.save(device);

        System.out.println("[DEBUG_LOG] Device token registered for driver " + request.getUsername() + ": " + request.getPushToken());

        return ResponseEntity.ok(Map.of("ok", true, "message", "Device token registered"));
    }
    @GetMapping("/driver-location")
    public ResponseEntity<?> getDriverLocation(@RequestParam String username) {
        User u = userRepository.findByUsername(username).orElse(null);
        if (u == null) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        return locationHistoryRepository.findTopByUserOrderByRecordedAtDesc(u)
                .map(loc -> ResponseEntity.ok(Map.of(
                        "ok", true,
                        "lat", loc.getLat(),
                        "lng", loc.getLng(),
                        "routeId", loc.getRouteId(),
                        "recordedAt", loc.getRecordedAt()
                )))
                .orElse(ResponseEntity.status(404).body(Map.of("ok", false, "message", "No location data found")));
    }

    private void checkNearbyWeatherRisks(User driver, Long routeId, double currentLat, double currentLng) {
        try {
            // Get the active version for the route to find the correct coordinates for risks
            String versionSql = "SELECT active_version_id FROM routes WHERE route_id = ?";
            Long versionId = jdbc.queryForObject(versionSql, Long.class, routeId);

            if (versionId == null) return;

            // Find significant risks on the current route
            // Join with route_geometry_points to get coordinates. 
            // If no geometry, we could check route_stops but usually geometry exists.
            String sql = """
                SELECT w.risk_level, w.temp_f, g.lat, g.lng
                FROM weather_segment_risk w
                JOIN route_geometry_points g ON w.segment_order = g.point_order
                WHERE w.route_id = ? AND g.version_id = ? 
                  AND w.risk_level IN ('Y', 'O', 'R', 'YELLOW', 'ORANGE', 'RED', 'HIGH', 'EXTREME', 'MEDIUM')
                ORDER BY w.observed_at DESC
                """;

            List<Map<String, Object>> risks = jdbc.queryForList(sql, routeId, versionId);

            // Fallback to route_stops if geometry join yielded nothing
            if (risks.isEmpty()) {
                sql = """
                    SELECT w.risk_level, w.temp_f, s.lat, s.lng
                    FROM weather_segment_risk w
                    JOIN route_stops s ON w.segment_order = s.stop_order
                    WHERE w.route_id = ? AND s.version_id = ? 
                      AND w.risk_level IN ('Y', 'O', 'R', 'YELLOW', 'ORANGE', 'RED', 'HIGH', 'EXTREME', 'MEDIUM')
                    ORDER BY w.observed_at DESC
                    """;
                risks = jdbc.queryForList(sql, routeId, versionId);
            }

            if (risks.isEmpty()) {
                return;
            }

            // Find the nearest significant risk
            Map<String, Object> nearestRisk = null;
            double minDistanceMeters = Double.MAX_VALUE;

            for (Map<String, Object> risk : risks) {
                double riskLat = NumberUtils.toDouble(risk.get("lat"));
                double riskLng = NumberUtils.toDouble(risk.get("lng"));
                double distance = NumberUtils.getDistance(currentLat, currentLng, riskLat, riskLng);

                if (distance < minDistanceMeters) {
                    minDistanceMeters = distance;
                    nearestRisk = risk;
                }
            }

            if (nearestRisk != null) {
                double distanceMiles = minDistanceMeters / 1609.34; // Convert meters to miles
                String riskLevel = (String) nearestRisk.get("risk_level");
                double tempF = NumberUtils.toDouble(nearestRisk.get("temp_f"));

                // Threshold for notification: e.g., 20 miles
                if (distanceMiles <= 50) {
                    String message;
                    String distanceStr = distanceMiles < 1 
                        ? "just down the road" 
                        : String.format("%.1f miles away", distanceMiles);
                    
                    String riskType = "Weather risk";
                    if (tempF >= 80) riskType = "High temperature";
                    
                    message = String.format("%s (%s) detected %s.", 
                        riskType, riskLevel, distanceStr);
                    
                    notificationService.checkAndNotify(driver, riskLevel, message);
                }
            }
        } catch (Exception e) {
            System.err.println("[ERROR] Failed to check nearby weather risks: " + e.getMessage());
        }
    }
}
