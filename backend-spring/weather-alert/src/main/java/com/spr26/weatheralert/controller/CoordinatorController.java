package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.dto.RouteImportRequest;
import com.spr26.weatheralert.dto.RouteUpdateRequest;
import com.spr26.weatheralert.model.DriverLocationHistory;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.DriverLocationHistoryRepository;
import com.spr26.weatheralert.repository.UserRepository;
import com.spr26.weatheralert.service.WeatherService;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.*;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api/coordinator")
public class CoordinatorController {

    private final UserRepository userRepository;
    private final DriverLocationHistoryRepository locationHistoryRepository;
    private final WeatherService weatherService;
    private final JdbcTemplate jdbc;

    public CoordinatorController(
            UserRepository userRepository,
            DriverLocationHistoryRepository locationHistoryRepository,
            WeatherService weatherService,
            JdbcTemplate jdbc
    ) {
        this.userRepository = userRepository;
        this.locationHistoryRepository = locationHistoryRepository;
        this.weatherService = weatherService;
        this.jdbc = jdbc;
    }

    @PutMapping("/routes/{id}")
    @Transactional
    public ResponseEntity<?> updateRoute(@PathVariable Long id, @RequestBody RouteUpdateRequest request) {
        // 1. Verify route exists
        List<Map<String, Object>> routes = jdbc.queryForList("SELECT active_version_id, assigned_driver_id FROM routes WHERE route_id = ?", id);
        if (routes.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("message", "Route not found"));
        }
        Object existingDriverIdObj = routes.get(0).get("assigned_driver_id");
        Long existingDriverId = existingDriverIdObj == null ? null : ((Number) existingDriverIdObj).longValue();

        // 2. Update route data
        String routeStatus = Optional.ofNullable(request.getStatus()).orElse("active").toLowerCase(Locale.ROOT);
        Long assignedDriverId = request.getAssignedDriverId() == null
                ? existingDriverId
                : request.getAssignedDriverId().longValue();

        jdbc.update("UPDATE routes SET title = ?, assigned_driver_id = ?, status = ? WHERE route_id = ?",
                request.getTitle(), assignedDriverId, routeStatus, id);

        try {
            // 3. Create a new version for the changes made
            Integer nextVersion = jdbc.queryForObject(
                    "SELECT COALESCE(MAX(version_number), 0) + 1 FROM route_versions WHERE route_id = ?",
                    Integer.class,
                    id
            );

            KeyHolder versionKeyHolder = new GeneratedKeyHolder();
            jdbc.update(connection -> {
                PreparedStatement ps = connection.prepareStatement(
                        "INSERT INTO route_versions (route_id, version_number, status) VALUES (?, ?, ?)",
                        Statement.RETURN_GENERATED_KEYS
                );
                ps.setLong(1, id);
                ps.setInt(2, nextVersion != null ? nextVersion : 1);
                ps.setString(3, "active");
                return ps;
            }, versionKeyHolder);

            long newVersionId = Objects.requireNonNull(versionKeyHolder.getKey()).longValue();

            // 4. Update old version to archived and link route to new version
            jdbc.update("UPDATE route_versions SET status = 'archived' WHERE route_id = ? AND version_id != ?", id, newVersionId);
            jdbc.update("UPDATE routes SET active_version_id = ? WHERE route_id = ?", newVersionId, id);

            // 5. Insert new stops on the route
            if (request.getStops() != null) {
                for (int i = 0; i < request.getStops().size(); i++) {
                    RouteUpdateRequest.StopDto stop = request.getStops().get(i);
                    jdbc.update(
                            "INSERT INTO route_stops (version_id, stop_order, name, lat, lng) VALUES (?, ?, ?, ?, ?)",
                            newVersionId, i + 1, stop.getName(), stop.getLat(), stop.getLng()
                    );
                }
            }

            // 6. Insert new geometry points using batch insert for performance, making it less points overall
            if (request.getGeometryPoints() != null && !request.getGeometryPoints().isEmpty()) {
                jdbc.batchUpdate(
                        "INSERT INTO route_geometry_points (version_id, point_order, lat, lng) VALUES (?, ?, ?, ?)",
                        request.getGeometryPoints(),
                        request.getGeometryPoints().size(),
                        (ps, point) -> {
                            int order = request.getGeometryPoints().indexOf(point) + 1;
                            ps.setLong(1, newVersionId);
                            ps.setInt(2, order);
                            ps.setDouble(3, point.getLat());
                            ps.setDouble(4, point.getLng());
                        }
                );
            }

            return ResponseEntity.ok(Map.of("message", "Route updated successfully", "newVersionId", newVersionId));
        } catch (Exception e) {
            System.err.println("Error updating route " + id + ": " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("message", "Failed to update route: " + e.getMessage()));
        }
    }

    private void initDatabase() {
        try {
            // Check if column exists first because MySQL for "IF NOT EXISTS" in ALTER TABLE differs. Causing an error without the check
            boolean columnExists = false;
            try {
                jdbc.execute("SELECT is_primary FROM routes LIMIT 1");
                columnExists = true;
            } catch (Exception e) {
                // Column probably doesn't exist
            }

            if (!columnExists) {
                jdbc.execute("ALTER TABLE routes ADD COLUMN is_primary BOOLEAN DEFAULT FALSE");
            }
        } catch (Exception e) {
            System.err.println("Note: Could not add is_primary column to routes: " + e.getMessage());
        }
    }

    @GetMapping("/stats")
    public ResponseEntity<?> getStats() {
        List<User> drivers = userRepository.findByRoleIgnoreCase("driver");
        long activeCount = 0;
        double totalTemp = 0;
        int tempCount = 0;
        int criticalAlerts = 0;

        for (User d : drivers) {
            Optional<DriverLocationHistory> latest = locationHistoryRepository.findTopByUserOrderByRecordedAtDesc(d);

            if (latest.isPresent()) {
                activeCount++;
                DriverLocationHistory loc = latest.get();

                try {
                    WeatherService.WeatherNow now = weatherService.getCurrent(loc.getLat(), loc.getLng());
                    totalTemp += now.tempF();
                    tempCount++;

                    String risk = weatherService.riskLevel(
                            now.tempF(),
                            now.precipitationMm(),
                            now.weatherCode()
                    );

                    if ("extreme".equalsIgnoreCase(risk)
                            || "high".equalsIgnoreCase(risk)
                            || "R".equals(risk)) {
                        criticalAlerts++;
                    }
                } catch (Exception e) {
                    // skip weather failure
                }
            }
        }

        double avgTemp = tempCount > 0 ? Math.round(totalTemp / tempCount) : 0;

        return ResponseEntity.ok(Map.of(
                "activeDrivers", activeCount,
                "criticalAlerts", criticalAlerts,
                "avgExternalTemp", avgTemp + "°F",
                "onSchedule", activeCount + "/" + drivers.size()
        ));
    }

    @GetMapping("/drivers")
    public ResponseEntity<?> getDrivers() {
        List<User> drivers = userRepository.findByRoleIgnoreCase("driver");
        List<Map<String, Object>> result = new ArrayList<>();

        for (User d : drivers) {
            Optional<DriverLocationHistory> latestOpt = locationHistoryRepository.findTopByUserOrderByRecordedAtDesc(d);

            if (latestOpt.isPresent()) {
                DriverLocationHistory latest = latestOpt.get();
                Map<String, Object> driverMap = new HashMap<>();

                driverMap.put("username", d.getUsername());
                driverMap.put("userId", d.getUserId());
                driverMap.put("fullName", d.getUsername());
                driverMap.put("driverId", "D" + String.format("%03d", d.getUserId()));
                driverMap.put("lat", latest.getLat());
                driverMap.put("lng", latest.getLng());
                // Find primary route for this driver if no active route is set in location history
                // We will prioritize the primary route for the coordinator view if it exists,
                Long primaryRouteId = null;
                try {
                    primaryRouteId = jdbc.query(
                        "SELECT route_id FROM routes WHERE assigned_driver_id = ? AND is_primary = TRUE LIMIT 1",
                        rs -> rs.next() ? rs.getLong(1) : null,
                        d.getUserId()
                    );
                } catch (Exception e) {
                    // ignore
                }

                if (primaryRouteId != null) {
                    driverMap.put("routeId", primaryRouteId);
                    driverMap.put("isShowingPrimary", true);
                } else {
                    driverMap.put("routeId", latest.getRouteId());
                }

                try {
                    WeatherService.WeatherNow now = weatherService.getCurrent(latest.getLat(), latest.getLng());
                    driverMap.put("tempF", Math.round(now.tempF()));
                    driverMap.put("condition", weatherService.summary(
                            now.weatherCode(),
                            now.precipitationMm(),
                            now.tempF(),
                            now.windSpeed()
                    ));
                    driverMap.put("risk", weatherService.riskLevel(
                            now.tempF(),
                            now.precipitationMm(),
                            now.weatherCode()
                    ));
                } catch (Exception e) {
                    driverMap.put("tempF", "--");
                    driverMap.put("condition", "Unknown");
                    driverMap.put("risk", "low");
                }

                double progress = 0.0;

                try {
                    Long versionId = jdbc.query(
                            "SELECT active_version_id FROM routes WHERE route_id = ?",
                            rs -> rs.next() ? rs.getLong(1) : null,
                            latest.getRouteId()
                    );

                    if (versionId != null && versionId > 0) {
                        Integer totalStops = jdbc.queryForObject(
                                "SELECT COUNT(*) FROM route_stops WHERE version_id = ?",
                                Integer.class,
                                versionId
                        );

                        if (totalStops != null && totalStops > 0) {
                            progress = 0.45;
                        }
                    }
                } catch (Exception e) {
                    progress = 0.0;
                }

                driverMap.put("progress", progress);
                result.add(driverMap);
            }
        }

        return ResponseEntity.ok(result);
    }

    @PostMapping("/import-route")
    @Transactional
    public ResponseEntity<?> importRoute(@RequestBody RouteImportRequest request) {
        if (request.getUsername() == null
                || request.getCoordinates() == null
                || request.getCoordinates().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid request data"));
        }

        User driver = userRepository.findByUsername(request.getUsername()).orElse(null);
        if (driver == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Driver not found"));
        }

        String routeTitle = request.getRouteName() != null && !request.getRouteName().isBlank()
                ? request.getRouteName()
                : "Imported Route " + System.currentTimeMillis();

        RouteImportRequest.Coordinate firstCoord = request.getCoordinates().get(0);
        RouteImportRequest.Coordinate lastCoord = request.getCoordinates().get(request.getCoordinates().size() - 1);

        String originName = firstCoord.getName() != null ? firstCoord.getName() : "Origin";
        String destinationName = lastCoord.getName() != null ? lastCoord.getName() : "Destination";

        KeyHolder routeKeyHolder = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(
                    "INSERT INTO routes (title, assigned_driver_id, status, is_primary) VALUES (?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, routeTitle);
            ps.setLong(2, driver.getUserId());
            ps.setString(3, "active");
            ps.setBoolean(4, Boolean.TRUE.equals(request.getIsPrimary()));
            return ps;
        }, routeKeyHolder);

        long routeId = Objects.requireNonNull(routeKeyHolder.getKey()).longValue();

        if (Boolean.TRUE.equals(request.getIsPrimary())) {
            jdbc.update("UPDATE routes SET is_primary = FALSE WHERE assigned_driver_id = ? AND route_id != ?",
                    driver.getUserId(), routeId);
        }

        KeyHolder versionKeyHolder = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(
                    "INSERT INTO route_versions (route_id, version_number, status) VALUES (?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setLong(1, routeId);
            ps.setInt(2, 1);
            ps.setString(3, "active");
            return ps;
        }, versionKeyHolder);

        long versionId = Objects.requireNonNull(versionKeyHolder.getKey()).longValue();

        jdbc.update(
                "UPDATE routes SET active_version_id = ? WHERE route_id = ?",
                versionId,
                routeId
        );

        // FIXED: Handle stops separately from coordinates
        List<RouteImportRequest.Stop> stops = request.getStops();
        if (stops == null || stops.isEmpty()) {
            // Fallback: auto-create origin and destination from geometry
            stops = new java.util.ArrayList<>();
            RouteImportRequest.Stop origin = new RouteImportRequest.Stop();
            origin.setName(originName);
            origin.setLat(request.getCoordinates().get(0).getLat());
            origin.setLng(request.getCoordinates().get(0).getLng());
            origin.setOrder(1);

            RouteImportRequest.Stop destination = new RouteImportRequest.Stop();
            destination.setName(destinationName);
            destination.setLat(request.getCoordinates().get(request.getCoordinates().size() - 1).getLat());
            destination.setLng(request.getCoordinates().get(request.getCoordinates().size() - 1).getLng());
            destination.setOrder(2);

            stops.add(origin);
            stops.add(destination);
        }

        // Insert stops
        for (int i = 0; i < stops.size(); i++) {
            RouteImportRequest.Stop stop = stops.get(i);
            jdbc.update(
                    "INSERT INTO route_stops (version_id, stop_order, name, lat, lng) VALUES (?, ?, ?, ?, ?)",
                    versionId,
                    stop.getOrder() != null ? stop.getOrder() : (i + 1),
                    stop.getName(),
                    stop.getLat(),
                    stop.getLng()
            );
        }

        // Insert geometry points (full route path) using batch insert for performance
        if (!request.getCoordinates().isEmpty()) {
            jdbc.batchUpdate(
                    "INSERT INTO route_geometry_points (version_id, point_order, lat, lng) VALUES (?, ?, ?, ?)",
                    request.getCoordinates(),
                    request.getCoordinates().size(),
                    (ps, coord) -> {
                        int order = request.getCoordinates().indexOf(coord) + 1;
                        ps.setLong(1, versionId);
                        ps.setInt(2, order);
                        ps.setDouble(3, coord.getLat());
                        ps.setDouble(4, coord.getLng());
                    }
            );
        }

        return ResponseEntity.ok(Map.of(
                "message", "Route imported and assigned successfully",
                "routeId", routeId,
                "title", routeTitle,
                "origin", originName,
                "destination", destinationName
        ));
    }

    @GetMapping("/routes")
    public ResponseEntity<?> getRoutes() {
        String sql = """
                SELECT
                    r.route_id AS routeId,
                    r.title AS title,
                    u.username AS driverUsername,
                    r.status AS status,
                    r.is_primary AS isPrimary,
                    (SELECT COUNT(*) FROM route_stops rs WHERE rs.version_id = r.active_version_id) AS stopCount
                FROM routes r
                LEFT JOIN users u ON r.assigned_driver_id = u.user_id
                ORDER BY r.route_id DESC
                """;
        List<Map<String, Object>> routes = jdbc.queryForList(sql);
        return ResponseEntity.ok(routes);
    }

    @PostMapping("/routes/{id}/set-primary")
    @Transactional
    public ResponseEntity<?> setPrimaryRoute(@PathVariable Long id) {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT assigned_driver_id FROM routes WHERE route_id = ?", id);
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("message", "Route not found"));
        }

        Object driverIdObj = rows.get(0).get("assigned_driver_id");
        if (driverIdObj != null) {
            jdbc.update("UPDATE routes SET is_primary = FALSE WHERE assigned_driver_id = ?", driverIdObj);
            jdbc.update("UPDATE routes SET is_primary = TRUE WHERE route_id = ?", id);
        }

        return ResponseEntity.ok(Map.of("message", "Primary route updated successfully"));
    }

    @PostMapping("/routes/{id}/assign-driver")
    @Transactional
    public ResponseEntity<?> assignDriverToRoute(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT assigned_driver_id, is_primary FROM routes WHERE route_id = ?", id);
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("message", "Route not found"));
        }

        Object existingDriverIdObj = rows.get(0).get("assigned_driver_id");
        Long currentDriverId = existingDriverIdObj == null ? null : ((Number) existingDriverIdObj).longValue();

        Object existingPrimaryObj = rows.get(0).get("is_primary");
        boolean currentIsPrimary = existingPrimaryObj instanceof Boolean ? (Boolean) existingPrimaryObj : false;

        String username = body.get("username") != null ? body.get("username").toString() : null;
        Boolean makePrimary = body.containsKey("isPrimary") && body.get("isPrimary") instanceof Boolean
                ? (Boolean) body.get("isPrimary")
                : currentIsPrimary;

        Long driverId = null;
        if (username != null && !username.isBlank()) {
            User driver = userRepository.findByUsername(username).orElse(null);
            if (driver == null || !"driver".equalsIgnoreCase(driver.getRole())) {
                return ResponseEntity.status(404).body(Map.of("message", "Driver not found"));
            }
            driverId = driver.getUserId() == null ? null : driver.getUserId().longValue();
        }

        jdbc.update("UPDATE routes SET assigned_driver_id = ?, is_primary = ? WHERE route_id = ?",
                driverId, Boolean.TRUE.equals(makePrimary), id);

        if (driverId == null) {
            jdbc.update("UPDATE routes SET is_primary = FALSE WHERE route_id = ?", id);
        } else if (Boolean.TRUE.equals(makePrimary)) {
            jdbc.update("UPDATE routes SET is_primary = FALSE WHERE assigned_driver_id = ? AND route_id != ?", driverId, id);
        }

        return ResponseEntity.ok(Map.of("message", "Driver assignment updated"));
    }

    @GetMapping("/routes/{id}")
    public ResponseEntity<?> getRouteDetail(@PathVariable Long id) {
        String routeSql = """
                SELECT
                    r.route_id AS routeId,
                    r.title AS title,
                    u.username AS driverUsername,
                    r.status AS status,
                    r.active_version_id AS versionId
                FROM routes r
                LEFT JOIN users u ON r.assigned_driver_id = u.user_id
                WHERE r.route_id = ?
                """;

        List<Map<String, Object>> routeRows = jdbc.queryForList(routeSql, id);
        if (routeRows.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("message", "Route not found"));
        }

        Map<String, Object> route = new HashMap<>(routeRows.get(0));
        Object versionIdObj = route.get("versionId");
        Long versionId = versionIdObj == null ? null : ((Number) versionIdObj).longValue();

        if (versionId != null) {
            String stopsSql = "SELECT name, lat, lng FROM route_stops WHERE version_id = ? ORDER BY stop_order ASC";
            List<Map<String, Object>> stops = jdbc.queryForList(stopsSql, versionId);
            route.put("stops", stops);

            String geometrySql = "SELECT lat, lng FROM route_geometry_points WHERE version_id = ? ORDER BY point_order ASC";
            List<Map<String, Object>> geometry = jdbc.queryForList(geometrySql, versionId);
            route.put("geometryPoints", geometry);
        }

        return ResponseEntity.ok(route);
    }

    @DeleteMapping("/routes/{id}")
    @Transactional
    public ResponseEntity<?> deleteRoute(@PathVariable Long id) {
        // Find version IDs to delete related records
        List<Long> versionIds = jdbc.queryForList("SELECT version_id FROM route_versions WHERE route_id = ?", Long.class, id);

        for (Long vId : versionIds) {
            jdbc.update("DELETE FROM route_stops WHERE version_id = ?", vId);
            jdbc.update("DELETE FROM route_geometry_points WHERE version_id = ?", vId);
        }

        jdbc.update("DELETE FROM route_versions WHERE route_id = ?", id);
        int deleted = jdbc.update("DELETE FROM routes WHERE route_id = ?", id);

        if (deleted > 0) {
            return ResponseEntity.ok(Map.of("message", "Route deleted successfully"));
        } else {
            return ResponseEntity.status(404).body(Map.of("message", "Route not found"));
        }
    }
}
