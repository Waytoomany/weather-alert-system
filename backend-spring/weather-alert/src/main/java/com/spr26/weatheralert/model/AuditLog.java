package com.spr26.weatheralert.model;


import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity
@Table(name = "audit_log")
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "audit_id")
    private Long auditId;
    @ManyToOne
    @JoinColumn(name = "actor_user_id")
    private User actor;
    @Column(name = "actor_role")
    private String actorRole;
    @Column(name = "action_type", nullable = false)
    private String actionType;
    @Column(name = "object_type", nullable = false)
    private String objectType;
    @Column(name = "object_id")
    private String objectId;
    @Column(name = "detail", columnDefinition = "json")
    private String detail;
    @Column(name = "timestamp_utc")
    private LocalDateTime timestampUtc;

    public Long getAuditId() {
        return auditId;
    }
    public User getActor() {
        return actor;
    }
    public String getActionType() {
        return actionType;
    }
    public LocalDateTime getTimestampUtc() {
        return timestampUtc;
    }


    public void setAuditId(Long auditId) {
        this.auditId = auditId;
    }
    public void setActor(User actor) {
        this.actor = actor;
    }
    public void setActionType(String actionType) {
        this.actionType = actionType;
    }
    public void setTimestampUtc(LocalDateTime timestampUtc) {
        this.timestampUtc = timestampUtc;
    }
    public void setObjectType(String objectType) {this.objectType = objectType;}
    public void setActorRole(String actorRole) {this.actorRole = actorRole;}
    public void setObjectId(String objectId) {this.objectId = objectId;}
    public void setDetail(String detail) {this.detail = detail;}
}