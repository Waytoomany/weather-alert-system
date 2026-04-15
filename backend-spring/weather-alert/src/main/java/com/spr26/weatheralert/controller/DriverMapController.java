package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.UserRepository;
import com.spr26.weatheralert.util.NumberUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api/driver")
public class DriverMapController {

    private final JdbcTemplate jdbc;
    private final UserRepository userRepository;

    public DriverMapController(JdbcTemplate jdbc, UserRepository userRepository) {
        this.jdbc = jdbc;
        this.userRepository = userRepository;
    }

    @GetMapping("/route-map")
    public ResponseEntity<?> routeMap(@RequestParam String username, @RequestParam long routeId) {
        long startTime = System.currentTimeMillis();
        System.out.println("[DEBUG_LOG] routeMap called: username=" + username + ", routeId=" + routeId);

        if (username == null || username.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Missing username"));
        }

        User u = userRepository.findByUsername(username).orElse(null);
        if (u == null) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        if (!"driver".equalsIgnoreCase(u.getRole()) && !"coordinator".equalsIgnoreCase(u.getRole())) {
            return ResponseEntity.status(403).body(Map.of("ok", false, "message", "Unauthorized role"));
        }

        // Makes sure route belongs to that driver
        Long versionId;
        try {
            if ("driver".equalsIgnoreCase(u.getRole())) {
                versionId = jdbc.query(
                        "SELECT active_version_id FROM routes WHERE route_id = ? AND assigned_driver_id = ?",
                        rs -> rs.next() ? rs.getLong(1) : null,
                        routeId, u.getUserId()
                );
            } else {
                // Coordinator can see any route
                versionId = jdbc.query(
                        "SELECT active_version_id FROM routes WHERE route_id = ?",
                        rs -> rs.next() ? rs.getLong(1) : null,
                        routeId
                );
            }
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] Failed to query versionId: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("ok", false, "message", "Database error: " + e.getMessage()));
        }

        if (versionId == null || versionId == 0) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "Route not found or no active version"));
        }

        System.out.println("[DEBUG_LOG] Found versionId=" + versionId + " for routeId=" + routeId);

        List<Map<String, Object>> stopsRows;
        List<Map<String, Object>> geomRows;
        try {
            stopsRows = jdbc.queryForList("""
                SELECT stop_order, name, address, lat, lng
                FROM route_stops
                WHERE version_id = ?
                ORDER BY stop_order ASC
                """, versionId);

            geomRows = jdbc.queryForList("""
                SELECT point_order, lat, lng
                FROM route_geometry_points
                WHERE version_id = ?
                ORDER BY point_order ASC
                """, versionId);
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] Failed to query stops or geometry: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("ok", false, "message", "Database error fetching points: " + e.getMessage()));
        }

        var stops = stopsRows.stream().map(r -> {
            Map<String, Object> stop = new HashMap<>();
            stop.put("order", r.get("stop_order"));
            stop.put("name", r.get("name") != null ? r.get("name") : "Stop " + r.get("stop_order"));
            stop.put("address", r.get("address"));
            stop.put("lat", NumberUtils.toDouble(r.get("lat")));
            stop.put("lng", NumberUtils.toDouble(r.get("lng")));
            return stop;
        }).toList();

        var geometry = geomRows.stream().map(r -> {
            Map<String, Object> point = new HashMap<>();
            point.put("lat", NumberUtils.toDouble(r.get("lat")));
            point.put("lng", NumberUtils.toDouble(r.get("lng")));
            point.put("order", r.get("point_order"));
            return point;
        }).toList();

        System.out.println("[DEBUG_LOG] Returning " + stops.size() + " stops and " + geometry.size() + " geometry points");

        long endTime = System.currentTimeMillis();
        System.out.println("[DEBUG_LOG] routeMap completed in " + (endTime - startTime) + "ms. Payload points: " + geometry.size());

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "routeId", routeId,
                "versionId", versionId,
                "stops", stops,
                "geometry", geometry
        ));
    }

}