package com.spr26.weatheralert.dto;

public record WeatherPointDto(
        int order,
        double lat,
        double lng,
        double tempF,
        double precipMm,
        double windSpeed,
        int weatherCode,
        String conditionSummary,
        String uvSummary,
        String riskLevel,
        String observedAt,
        String refreshedAt
) {}
