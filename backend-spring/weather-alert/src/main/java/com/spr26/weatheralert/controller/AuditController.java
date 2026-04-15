package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.dto.AuditLogRequest;
import com.spr26.weatheralert.dto.AuditLogResponse;
import com.spr26.weatheralert.service.AuditService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api/audit")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {
        this.auditService = auditService;
    }

    @PostMapping("/log")
    public ResponseEntity<?> logAction(@RequestBody AuditLogRequest request) {

        if (request.getUsername() == null || request.getUsername().isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Username is required"));
        }

        auditService.logAction(
                request.getUsername(),
                request.getAction(),
                request.getObjectType() != null ? request.getObjectType() : "USER",
                request.getObjectId(),
                request.getDetail()
        );

        return ResponseEntity.ok(Map.of("message", "Audit logged"));
    }

    @GetMapping
    public ResponseEntity<List<AuditLogResponse>> getAuditLogs() {
        return ResponseEntity.ok(auditService.getAuditTrail());
    }
}