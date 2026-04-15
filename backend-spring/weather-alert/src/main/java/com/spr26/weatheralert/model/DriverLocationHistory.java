package com.spr26.weatheralert.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "driver_location_history", indexes = {
    @Index(name = "idx_driver_timestamp", columnList = "user_id, recorded_at")
})
public class DriverLocationHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "route_id")
    private Long routeId;

    @Column(nullable = false)
    private Double lat;

    @Column(nullable = false)
    private Double lng;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    public DriverLocationHistory() {}

    public DriverLocationHistory(User user, Long routeId, Double lat, Double lng, Instant recordedAt) {
        this.user = user;
        this.routeId = routeId;
        this.lat = lat;
        this.lng = lng;
        this.recordedAt = recordedAt;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public Long getRouteId() { return routeId; }
    public void setRouteId(Long routeId) { this.routeId = routeId; }

    public Double getLat() { return lat; }
    public void setLat(Double lat) { this.lat = lat; }

    public Double getLng() { return lng; }
    public void setLng(Double lng) { this.lng = lng; }

    public Instant getRecordedAt() { return recordedAt; }
    public void setRecordedAt(Instant recordedAt) { this.recordedAt = recordedAt; }
}
