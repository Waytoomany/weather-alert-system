package com.spr26.weatheralert.service;

import com.spr26.weatheralert.util.NumberUtils;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
public class WeatherService {

    private final RestTemplate restTemplate = new RestTemplate();
    private static final int MAX_BATCH_SIZE = 50;
    private static final long WEATHER_CACHE_TTL_MS = 15 * 60 * 1000L;

    private final ConcurrentMap<String, CachedWeather> weatherCache = new ConcurrentHashMap<>();

    public record WeatherNow(
            double tempF,
            double precipitationMm,
            int weatherCode,
            double uvIndex,
            double windSpeed,
            Instant observedAt
    ) {}

    private record CachedWeather(long cachedAtMs, WeatherNow weather) {}

    public List<WeatherNow> getBatch(List<Double> lats, List<Double> lngs) {
        if (lats == null || lngs == null || lats.size() != lngs.size()) {
            return List.of();
        }
        if (lats.isEmpty()) return List.of();

        System.out.println("[DEBUG_LOG] WeatherService.getBatch requesting " + lats.size() + " points");

        List<WeatherNow> results = new ArrayList<>();
        for (int i = 0; i < lats.size(); i++) {
            results.add(null);
        }

        List<Integer> uncachedIndexes = new ArrayList<>();
        List<Double> uncachedLats = new ArrayList<>();
        List<Double> uncachedLngs = new ArrayList<>();

        long nowMs = System.currentTimeMillis();

        for (int i = 0; i < lats.size(); i++) {
            double lat = lats.get(i);
            double lng = lngs.get(i);
            String key = cacheKey(lat, lng);
            CachedWeather cachedWeather = weatherCache.get(key);

            if (cachedWeather != null && nowMs - cachedWeather.cachedAtMs() < WEATHER_CACHE_TTL_MS) {
                results.set(i, cachedWeather.weather());
            } else {
                uncachedIndexes.add(i);
                uncachedLats.add(lat);
                uncachedLngs.add(lng);
            }
        }

        for (int start = 0; start < uncachedIndexes.size(); start += MAX_BATCH_SIZE) {
            int end = Math.min(start + MAX_BATCH_SIZE, uncachedIndexes.size());

            List<Integer> chunkIndexes = uncachedIndexes.subList(start, end);
            List<Double> chunkLats = uncachedLats.subList(start, end);
            List<Double> chunkLngs = uncachedLngs.subList(start, end);

            List<WeatherNow> fetched = fetchBatchFromProvider(chunkLats, chunkLngs);

            for (int i = 0; i < chunkIndexes.size(); i++) {
                int originalIndex = chunkIndexes.get(i);
                WeatherNow weather = i < fetched.size() ? fetched.get(i) : null;
                results.set(originalIndex, weather);

                if (weather != null) {
                    String key = cacheKey(lats.get(originalIndex), lngs.get(originalIndex));
                    weatherCache.put(key, new CachedWeather(System.currentTimeMillis(), weather));
                }
            }
        }

        return results;
    }

    private List<WeatherNow> fetchBatchFromProvider(List<Double> lats, List<Double> lngs) {
        if (lats == null || lngs == null || lats.size() != lngs.size()) {
            return List.of();
        }
        if (lats.isEmpty()) return List.of();

        String latStr = String.join(",", lats.stream().map(String::valueOf).toList());
        String lngStr = String.join(",", lngs.stream().map(String::valueOf).toList());

        String url = "https://api.open-meteo.com/v1/forecast" +
                "?latitude=" + latStr +
                "&longitude=" + lngStr +
                "&current=temperature_2m,precipitation,weather_code,uv_index,wind_speed_10m" +
                "&temperature_unit=celsius" +
                "&wind_speed_unit=kmh" +
                "&timezone=UTC";

        try {
            @SuppressWarnings("unchecked")
            Object response = restTemplate.getForObject(url, Object.class);
            if (response == null) {
                System.err.println("[ERROR_LOG] Open-Meteo getBatch returned null for URL: " + url);
                return defaultWeatherList(lats.size());
            }

            List<Map<String, Object>> currentList;
            if (lats.size() == 1) {
                if (!(response instanceof Map)) {
                    System.err.println("[ERROR_LOG] Open-Meteo getBatch expected Map for 1 coord, got: " + response.getClass().getName());
                    return defaultWeatherList(lats.size());
                }
                Map<String, Object> json = (Map<String, Object>) response;
                Map<String, Object> current = (Map<String, Object>) json.get("current");
                currentList = List.of(current);
            } else {
                if (!(response instanceof List)) {
                    System.err.println("[ERROR_LOG] Open-Meteo getBatch expected List for multiple coords, got: " + response.getClass().getName());
                    if (response instanceof Map) {
                        Map<String, Object> json = (Map<String, Object>) response;
                        Map<String, Object> current = (Map<String, Object>) json.get("current");
                        currentList = List.of(current);
                    } else {
                        return defaultWeatherList(lats.size());
                    }
                } else {
                    List<Map<String, Object>> jsonList = (List<Map<String, Object>>) response;
                    currentList = jsonList.stream().map(json -> (Map<String, Object>) json.get("current")).toList();
                }
            }

            List<WeatherNow> results = new ArrayList<>();
            for (Map<String, Object> current : currentList) {
                if (current == null) {
                    results.add(defaultWeatherNow());
                    continue;
                }

                try {
                    double tempC = NumberUtils.toDouble(current.get("temperature_2m"));
                    double precip = NumberUtils.toDouble(current.get("precipitation"));
                    int code = (int) Math.round(NumberUtils.toDouble(current.get("weather_code")));
                    double uv = NumberUtils.toDouble(current.get("uv_index"));
                    double wind = NumberUtils.toDouble(current.get("wind_speed_10m"));

                    String timeStr = String.valueOf(current.get("time"));
                    String fixed = timeStr != null ? timeStr.trim() : "";
                    if (fixed.isEmpty() || "null".equalsIgnoreCase(fixed)) {
                        results.add(defaultWeatherNow());
                        continue;
                    }

                    if (fixed.length() == 16) {
                        fixed = fixed + ":00Z";
                    } else if (!fixed.endsWith("Z")) {
                        fixed = fixed + "Z";
                    }
                    fixed = fixed.replace("ZZ", "Z");

                    Instant observedAt;
                    try {
                        observedAt = Instant.parse(fixed);
                    } catch (Exception e) {
                        observedAt = Instant.now();
                    }

                    double tempF = (tempC * 9.0 / 5.0) + 32.0;
                    results.add(new WeatherNow(tempF, precip, code, uv, wind, observedAt));
                } catch (Exception e) {
                    System.err.println("[ERROR_LOG] Failed to parse individual weather point: " + e.getMessage());
                    results.add(defaultWeatherNow());
                }
            }

            while (results.size() < lats.size()) {
                results.add(defaultWeatherNow());
            }
            if (results.size() > lats.size()) {
                return new ArrayList<>(results.subList(0, lats.size()));
            }

            return results;
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] Open-Meteo getBatch global failure: " + e.getMessage());
            return defaultWeatherList(lats.size());
        }
    }

    public WeatherNow getCurrent(double lat, double lng) {
        System.out.println("[DEBUG_LOG] WeatherService.getCurrent requesting lat=" + lat + ", lng=" + lng);

        String key = cacheKey(lat, lng);
        CachedWeather cachedWeather = weatherCache.get(key);
        long nowMs = System.currentTimeMillis();

        if (cachedWeather != null && nowMs - cachedWeather.cachedAtMs() < WEATHER_CACHE_TTL_MS) {
            return cachedWeather.weather();
        }

        String url =
                "https://api.open-meteo.com/v1/forecast" +
                        "?latitude=" + lat +
                        "&longitude=" + lng +
                        "&current=temperature_2m,precipitation,weather_code,uv_index,wind_speed_10m" +
                        "&temperature_unit=celsius" +
                        "&wind_speed_unit=kmh" +
                        "&timezone=UTC";

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> json = restTemplate.getForObject(url, Map.class);
            if (json == null) {
                System.err.println("[ERROR_LOG] Open-Meteo getCurrent returned null for URL: " + url);
                WeatherNow fallback = defaultWeatherNow();
                weatherCache.put(key, new CachedWeather(System.currentTimeMillis(), fallback));
                return fallback;
            }

            @SuppressWarnings("unchecked")
            Map<String, Object> current = (Map<String, Object>) json.get("current");
            if (current == null) {
                System.err.println("[ERROR_LOG] Open-Meteo getCurrent missing 'current' field. Response: " + json);
                WeatherNow fallback = defaultWeatherNow();
                weatherCache.put(key, new CachedWeather(System.currentTimeMillis(), fallback));
                return fallback;
            }

            double tempC = NumberUtils.toDouble(current.get("temperature_2m"));
            double precip = NumberUtils.toDouble(current.get("precipitation"));
            int code = (int) Math.round(NumberUtils.toDouble(current.get("weather_code")));
            double uv = NumberUtils.toDouble(current.get("uv_index"));
            double wind = NumberUtils.toDouble(current.get("wind_speed_10m"));

            String timeStr = String.valueOf(current.get("time"));
            String fixed = timeStr;
            if (fixed != null) {
                fixed = fixed.trim();
            }
            if (fixed == null || fixed.isEmpty() || "null".equalsIgnoreCase(fixed)) {
                WeatherNow fallback = defaultWeatherNow();
                weatherCache.put(key, new CachedWeather(System.currentTimeMillis(), fallback));
                return fallback;
            }

            if (fixed.length() == 16) {
                fixed = fixed + ":00Z";
            } else if (!fixed.endsWith("Z")) {
                fixed = fixed + "Z";
            }

            fixed = fixed.replace("ZZ", "Z").replace("TT", "T");

            Instant observedAt;
            try {
                observedAt = Instant.parse(fixed);
            } catch (Exception e) {
                System.err.println("[ERROR_LOG] Failed to parse weather time '" + fixed + "'. Falling back to now. Error: " + e.getMessage());
                observedAt = Instant.now();
            }

            double tempF = (tempC * 9.0 / 5.0) + 32.0;
            WeatherNow weatherNow = new WeatherNow(tempF, precip, code, uv, wind, observedAt);
            weatherCache.put(key, new CachedWeather(System.currentTimeMillis(), weatherNow));
            return weatherNow;
        } catch (Exception e) {
            System.err.println("[ERROR_LOG] Open-Meteo getCurrent failure for " + lat + "," + lng + ": " + e.getMessage());
            WeatherNow fallback = defaultWeatherNow();
            weatherCache.put(key, new CachedWeather(System.currentTimeMillis(), fallback));
            return fallback;
        }
    }
    private String cacheKey(double lat, double lng) {
        return NumberUtils.roundCoord(lat) + ":" + NumberUtils.roundCoord(lng);
    }

    private WeatherNow defaultWeatherNow() {
        return new WeatherNow(72.0, 0.0, 0, 1.0, 5.0, Instant.now());
    }

    private List<WeatherNow> defaultWeatherList(int size) {
        List<WeatherNow> fallback = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            fallback.add(defaultWeatherNow());
        }
        return fallback;
    }

    public String riskLevel(double tempF, double precipitationMm, int weatherCode) {
        // Simple rules ( We can fine tune this later)
        if (tempF >= 90.0) return "R";
        if (tempF >= 80.0) return "Y";
        if (precipitationMm >= 5.0) return "Y";
        return "G";
    }

    public String summary(int weatherCode, double precipitationMm, double tempF, double windSpeed) {
        String base = switch (weatherCode) {
            case 0 -> "Clear skies";
            case 1, 2, 3 -> "Partly cloudy";
            case 45, 48 -> "Foggy";
            case 51, 53, 55 -> "Drizzle";
            case 56, 57 -> "Freezing Drizzle";
            case 61, 63, 65 -> "Rainy";
            case 66, 67 -> "Freezing Rain";
            case 71, 73, 75 -> "Snowy";
            case 77 -> "Snow grains";
            case 80, 81, 82 -> "Rain showers";
            case 85, 86 -> "Snow showers";
            case 95 -> "Thunderstorm";
            case 96, 99 -> "Thunderstorm with hail";
            default -> precipitationMm > 0 ? "Precipitation" : "Clear/Cloudy";
        };

        if (windSpeed >= 40.0) {
            base += ", high winds";
        } else if (windSpeed >= 20.0) {
            base += ", windy";
        }

        if (tempF >= 90.0) {
            return base + ", high heat";
        } else if (tempF >= 80.0) {
            return base + ", warm";
        }
        return base;
    }

    public String uvSummary(double uvIndex) {
        if (uvIndex <= 2) return "Low";
        if (uvIndex <= 5) return "Moderate";
        if (uvIndex <= 7) return "High";
        if (uvIndex <= 10) return "Very High";
        return "Extreme";
    }

}