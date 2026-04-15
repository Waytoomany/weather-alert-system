package com.spr26.weatheralert.dto;

public class LocationRequest {
    private String username;
    private double lat;
    private double lng;
    private Long routeId;
    private Long timestamp;

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public double getLat() { return lat; }
    public void setLat(double lat) { this.lat = lat; }

    public double getLng() { return lng; }
    public void setLng(double lng) { this.lng = lng; }

    public Long getRouteId() { return routeId; }
    public void setRouteId(Long routeId) { this.routeId = routeId; }

    public Long getTimestamp() { return timestamp; }
    public void setTimestamp(Long timestamp) { this.timestamp = timestamp; }
}
