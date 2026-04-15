package com.spr26.weatheralert.dto;

import java.util.List;

public class RouteImportRequest {
    private String username;
    private String routeName;
    private Boolean isPrimary;
    private List<Coordinate> coordinates; // Geometry points
    private List<Stop> stops; // Meaningful stops only

    public static class Coordinate {
        private double lat;
        private double lng;
        private String name;

        public double getLat() { return lat; }
        public void setLat(double lat) { this.lat = lat; }
        public double getLng() { return lng; }
        public void setLng(double lng) { this.lng = lng; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
    }

    public static class Stop {
        private String name;
        private double lat;
        private double lng;
        private Integer order;

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public double getLat() { return lat; }
        public void setLat(double lat) { this.lat = lat; }
        public double getLng() { return lng; }
        public void setLng(double lng) { this.lng = lng; }
        public Integer getOrder() { return order; }
        public void setOrder(Integer order) { this.order = order; }
    }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getRouteName() { return routeName; }
    public void setRouteName(String routeName) { this.routeName = routeName; }
    public List<Coordinate> getCoordinates() { return coordinates; }
    public void setCoordinates(List<Coordinate> coordinates) { this.coordinates = coordinates; }
    public List<Stop> getStops() { return stops; }
    public void setStops(List<Stop> stops) { this.stops = stops; }
    public Boolean getIsPrimary() { return isPrimary; }
    public void setIsPrimary(Boolean isPrimary) { this.isPrimary = isPrimary; }
}
