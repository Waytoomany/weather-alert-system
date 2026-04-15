package com.spr26.weatheralert.service;

import com.spr26.weatheralert.model.DriverDevice;
import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.DriverDeviceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final DriverDeviceRepository deviceRepository;
    private final RestTemplate restTemplate = new RestTemplate();

    // Track last known risk level per driver
    private final Map<Integer, String> driverLastRisk = new ConcurrentHashMap<>();
    private final Map<Integer, Long> lastNotificationTime = new ConcurrentHashMap<>();

    private static final long MIN_NOTIFICATION_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

    public NotificationService(DriverDeviceRepository deviceRepository) {
        this.deviceRepository = deviceRepository;
    }

    public void checkAndNotify(User driver, String newRiskLevel, String message) {
        if (driver == null || driver.getUserId() == null || newRiskLevel == null || newRiskLevel.isBlank()) {
            return;
        }

        Integer driverId = driver.getUserId();
        String normalizedRisk = newRiskLevel.trim().toUpperCase();
        String oldRisk = driverLastRisk.get(driverId);
        Long lastTime = lastNotificationTime.get(driverId);
        long now = System.currentTimeMillis();

        boolean isRiskChanged = !Objects.equals(normalizedRisk, oldRisk);
        boolean isCooldownExpired = lastTime == null || (now - lastTime) > MIN_NOTIFICATION_INTERVAL_MS;

        // Notify if risk changed to something significant OR if enough time passed and it's still significant
        if ((isRiskChanged || isCooldownExpired) && !"G".equals(normalizedRisk) && !"LOW".equals(normalizedRisk)) {
            driverLastRisk.put(driverId, normalizedRisk);
            lastNotificationTime.put(driverId, now);
            sendPushNotification(driver, "Weather Alert", message);
        }
    }

    private void sendPushNotification(User driver, String title, String body) {
        List<DriverDevice> devices = deviceRepository.findByUser(driver);

        if (devices == null || devices.isEmpty()) {
            log.debug("No registered devices found for driver {}", driver.getUsername());
            return;
        }

        for (DriverDevice device : devices) {
            if (device.getPushToken() == null || device.getPushToken().isBlank()) {
                log.warn("Skipping device with missing push token for driver {}", driver.getUsername());
                continue;
            }

            try {
                Map<String, Object> payload = new HashMap<>();
                payload.put("to", device.getPushToken());
                payload.put("title", title);
                payload.put("body", body);
                payload.put("sound", "default");
                payload.put("data", Map.of("type", "WEATHER_ALERT"));

                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);

                HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

                restTemplate.postForObject(
                        "https://exp.host/--/api/v2/push/send",
                        request,
                        String.class
                );
            } catch (Exception e) {
                log.error("Failed to send push to {}: {}", device.getPushToken(), e.getMessage());
            }
        }
    }
}