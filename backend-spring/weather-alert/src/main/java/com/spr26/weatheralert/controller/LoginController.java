package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.model.LoginRequest;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.UserRepository;
import com.spr26.weatheralert.service.LoginService;
import com.spr26.weatheralert.util.NumberUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api")
public class LoginController {

    private final LoginService loginService;
    private final UserRepository userRepository;
    private final JdbcTemplate jdbc;

    public LoginController(LoginService loginService, UserRepository userRepository, JdbcTemplate jdbc) {
        this.loginService = loginService;
        this.userRepository = userRepository;
        this.jdbc = jdbc;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {

        if (req.getUsername() == null || req.getPassword() == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("ok", false, "message", "Missing username or password"));
        }

        User u = loginService.authenticate(req.getUsername(), req.getPassword());
        if (u == null) {
            return ResponseEntity.status(401)
                    .body(Map.of("ok", false, "message", "Invalid username or password"));
        }

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "role", u.getRole(),
                "username", u.getUsername(),
                "token", "dummy-jwt-token-" + u.getUserId() + "-" + System.currentTimeMillis(),
                "forceReset", Boolean.TRUE.equals(u.getForcePasswordReset()),
                "securityQuestionsSet", Boolean.TRUE.equals(u.getSecurityQuestionsSet())
        ));
    }

    @GetMapping("/driver/routes")
    public ResponseEntity<?> driverRoutes(@RequestParam String username) {

        if (username == null || username.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "ok", false,
                    "message", "Missing username"
            ));
        }

        User u = userRepository.findByUsername(username).orElse(null);
        if (u == null) {
            return ResponseEntity.status(404).body(Map.of(
                    "ok", false,
                    "message", "User not found"
            ));
        }

        if (!"driver".equalsIgnoreCase(u.getRole())) {
            return ResponseEntity.status(403).body(Map.of(
                    "ok", false,
                    "message", "User is not a driver"
            ));
        }

        // Pull origin and destination from the first and last stops of the active route
        // Pull currentTemp from the latest weather risk record.
        String sql = """
                SELECT
                  r.route_id AS id,
                  COALESCE(
                    (
                      SELECT COALESCE(rs.name, rs.address, CONCAT(rs.lat, ',', rs.lng))
                      FROM route_stops rs
                      WHERE rs.version_id = r.active_version_id
                      ORDER BY rs.stop_order ASC
                      LIMIT 1
                    ),
                    'Unknown'
                  ) AS origin,
                  COALESCE(
                    (
                      SELECT COALESCE(rs.name, rs.address, CONCAT(rs.lat, ',', rs.lng))
                      FROM route_stops rs
                      WHERE rs.version_id = r.active_version_id
                      ORDER BY rs.stop_order DESC
                      LIMIT 1
                    ),
                    'Unknown'
                  ) AS destination,
                  r.status AS status,
                  (
                    SELECT w.temp_f
                    FROM weather_segment_risk w
                    WHERE w.route_id = r.route_id
                    ORDER BY w.observed_at DESC
                    LIMIT 1
                  ) AS currentTemp,
                  (
                    SELECT rs.lat
                    FROM route_stops rs
                    WHERE rs.version_id = r.active_version_id
                    ORDER BY rs.stop_order ASC
                    LIMIT 1
                  ) AS start_lat,
                  (
                    SELECT rs.lng
                    FROM route_stops rs
                    WHERE rs.version_id = r.active_version_id
                    ORDER BY rs.stop_order ASC
                    LIMIT 1
                  ) AS start_lng
                FROM routes r
                WHERE r.assigned_driver_id = ?
                ORDER BY r.is_primary DESC, r.created_at_utc DESC
                LIMIT 25
                """;

        List<Map<String, Object>> rows = jdbc.queryForList(sql, u.getUserId());

        // Changes to the shape the React page expects.
        List<Map<String, Object>> out = rows.stream().map(row -> {
            Object tempObj = row.get("currentTemp");
            double temp = 0.0;

            if (tempObj instanceof BigDecimal bd) {
                temp = bd.doubleValue();
            } else if (tempObj instanceof Number n) {
                temp = n.doubleValue();
            }

            return Map.of(
                    "id", row.get("id"),
                    "origin", row.get("origin"),
                    "destination", row.get("destination"),
                    "status", row.get("status"),
                    "currentTemp", temp,
                    "lat", NumberUtils.toDouble(row.get("start_lat")),
                    "lng", NumberUtils.toDouble(row.get("start_lng"))
            );
        }).toList();

        return ResponseEntity.ok(out);
    }

}