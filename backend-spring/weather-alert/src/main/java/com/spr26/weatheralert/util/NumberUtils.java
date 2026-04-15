package com.spr26.weatheralert.util;

import java.math.BigDecimal;

public class NumberUtils {

    public static double toDouble(Object v) {
        if (v == null) return 0.0;
        if (v instanceof BigDecimal bd) return bd.doubleValue();
        if (v instanceof Number n) return n.doubleValue();
        try {
            String s = v.toString();
            if (s.isBlank()) return 0.0;
            return Double.parseDouble(s);
        } catch (Exception e) {
            return 0.0;
        }
    }

    public static double roundCoord(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public static double round1(double x) {
        return Math.round(x * 10.0) / 10.0;
    }

     //  formula to calculate distance between two points in meters.
    public static double getDistance(double lat1, double lon1, double lat2, double lon2) {
        final double earthRadiusMeters = 6371e3;
        double phi1 = Math.toRadians(lat1);
        double phi2 = Math.toRadians(lat2);
        double deltaPhi = Math.toRadians(lat2 - lat1);
        double deltaLambda = Math.toRadians(lon2 - lon1);

        double a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
                   Math.cos(phi1) * Math.cos(phi2) *
                   Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return earthRadiusMeters * c;
    }
}
