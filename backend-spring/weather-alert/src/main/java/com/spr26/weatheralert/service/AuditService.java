package com.spr26.weatheralert.service;
import com.spr26.weatheralert.dto.AuditLogResponse;
import com.spr26.weatheralert.model.AuditLog;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.AuditRepository;
import com.spr26.weatheralert.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.List;


@Service
public class AuditService {
    private final AuditRepository auditRepository;
    private final UserRepository userRepository;
    public AuditService(AuditRepository auditRepository,
                        UserRepository userRepository) {
        this.auditRepository = auditRepository;
        this.userRepository = userRepository;
    }
    public void logAction(String username, String action) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        AuditLog log = new AuditLog();
        log.setActor(user);       
        log.setActorRole(user.getRole());
        log.setActionType(action);
        log.setObjectType("USER");
        log.setTimestampUtc(LocalDateTime.now());

        auditRepository.save(log);
    }

    public void logAction(String username, String action, String objectType, String objectId, String detail) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));

        AuditLog log = new AuditLog();
        log.setActor(user);
        log.setActorRole(user.getRole());
        log.setActionType(action);
        log.setObjectType(objectType);
        log.setObjectId(objectId);
        log.setDetail(detail);
        log.setTimestampUtc(LocalDateTime.now());

        auditRepository.save(log);
    }

    public List<AuditLogResponse> getAuditTrail()
    {
        List<Object[]> rows = auditRepository.findAuditTrailRows();

        return rows.stream().map(row -> new AuditLogResponse(
                row[0] != null ? row[0].toString() :null,
                row[1] != null ? row[1].toString() :null,
                row[2] != null ? row[2].toString() :null,
                row[3] != null ? row[3].toString() :null,
                row[4] != null ? row[4].toString() :null,
                row[5] != null ? row[5].toString() :null,
                row[6] != null ? row[6].toString() :null,
                row[7] != null ? row[7].toString() :null
        )).toList();
    }
}