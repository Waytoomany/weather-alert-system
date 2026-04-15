package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.model.Alert;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.AlertRepository;
import com.spr26.weatheralert.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/alerts")
public class AlertController {

    private final AlertRepository alertRepository;
    private final UserRepository userRepository;

    public AlertController(AlertRepository alertRepository, UserRepository userRepository) {
        this.alertRepository = alertRepository;
        this.userRepository = userRepository;
    }

    @PostMapping
    public ResponseEntity<?> createAlert(@RequestBody Map<String, Object> payload) {
        String username = (String) payload.get("username");
        String title = (String) payload.get("title");
        String type = (String) payload.get("type");

        if (username == null || title == null || type == null) {
            return ResponseEntity.badRequest().body("Missing required fields");
        }

        Optional<User> userOpt = userRepository.findByUsername(username);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(404).body("User not found");
        }
        User user = userOpt.get();

        Alert alert = new Alert();
        alert.setUser(user);
        alert.setTitle(title);
        alert.setType(type);
        alert.setCreatedAt(LocalDateTime.now());
        alert.setAcknowledged(false);

        alertRepository.save(alert);
        return ResponseEntity.ok(mapAlert(alert));
    }

    @GetMapping
    public ResponseEntity<?> getAlerts(@RequestParam(required = false) String username) {
        List<Alert> alerts;
        if (username != null && !username.isEmpty()) {
            Optional<User> userOpt = userRepository.findByUsername(username);
            if (userOpt.isEmpty()) {
                return ResponseEntity.status(404).body("User not found");
            }
            alerts = alertRepository.findByUserOrderByCreatedAtDesc(userOpt.get());
        } else {
            // Coordinator view: show all recent alerts (limited to 50 for safety)
            alerts = alertRepository.findAll();
            alerts.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
            if (alerts.size() > 50) {
                alerts = alerts.subList(0, 50);
            }
        }

        return ResponseEntity.ok(alerts.stream().map(this::mapAlert).collect(Collectors.toList()));
    }

    @PostMapping("/{id}/acknowledge")
    public ResponseEntity<?> acknowledgeAlert(@PathVariable Long id) {
        Optional<Alert> alertOpt = alertRepository.findById(id);
        if (alertOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Alert not found");
        }

        Alert alert = alertOpt.get();
        alert.setAcknowledged(true);
        alert.setAcknowledgedAt(LocalDateTime.now());
        alertRepository.save(alert);

        return ResponseEntity.ok(mapAlert(alert));
    }

    private Map<String, Object> mapAlert(Alert alert) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", alert.getId());
        map.put("userId", alert.getUser().getUserId());
        map.put("username", alert.getUser().getUsername());
        map.put("title", alert.getTitle());
        map.put("type", alert.getType());
        map.put("createdAt", alert.getCreatedAt().toString());
        map.put("acknowledged", alert.isAcknowledged());
        map.put("acknowledgedAt", alert.getAcknowledgedAt() != null ? alert.getAcknowledgedAt().toString() : null);
        return map;
    }
}
