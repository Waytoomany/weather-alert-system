package com.spr26.weatheralert.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "driver_devices")
public class DriverDevice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "device_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "push_token", nullable = false, length = 255)
    private String pushToken;

    @Column(name = "device_type", length = 50)
    private String deviceType;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public DriverDevice() {}

    public DriverDevice(User user, String pushToken, String deviceType, Instant updatedAt) {
        this.user = user;
        this.pushToken = pushToken;
        this.deviceType = deviceType;
        this.updatedAt = updatedAt;
    }

    @PrePersist
    @PreUpdate
    public void syncUpdatedAt() {
        if (updatedAt == null) {
            updatedAt = Instant.now();
        } else {
            updatedAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public String getPushToken() { return pushToken; }
    public void setPushToken(String pushToken) { this.pushToken = pushToken; }

    public String getDeviceType() { return deviceType; }
    public void setDeviceType(String deviceType) { this.deviceType = deviceType; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
