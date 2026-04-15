package com.spr26.weatheralert.dto;

import java.util.List;

public class RouteUpdateRequest {

    private String title;
    private Long assignedDriverId;
    private String status;
    private List<StopDto> stops;
    private List<GeometryPointDto> geometryPoints;

    public static class StopDto {

        private String name;
        private double lat;
        private double lng;

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }

        public double getLat() {
            return lat;
        }

        public void setLat(double lat) {
            this.lat = lat;
        }

        public double getLng() {
            return lng;
        }

        public void setLng(double lng) {
            this.lng = lng;
        }
    }

    public static class GeometryPointDto {

        private double lat;
        private double lng;

        public double getLat() {
            return lat;
        }

        public void setLat(double lat) {
            this.lat = lat;
        }

        public double getLng() {
            return lng;
        }

        public void setLng(double lng) {
            this.lng = lng;
        }
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public Long getAssignedDriverId() {
        return assignedDriverId;
    }

    public void setAssignedDriverId(Long assignedDriverId) {
        this.assignedDriverId = assignedDriverId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public List<StopDto> getStops() {
        return stops;
    }

    public void setStops(List<StopDto> stops) {
        this.stops = stops;
    }

    public List<GeometryPointDto> getGeometryPoints() {
        return geometryPoints;
    }

    public void setGeometryPoints(List<GeometryPointDto> geometryPoints) {
        this.geometryPoints = geometryPoints;
    }
}