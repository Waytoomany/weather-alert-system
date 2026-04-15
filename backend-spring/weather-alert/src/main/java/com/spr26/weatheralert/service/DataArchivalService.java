package com.spr26.weatheralert.service;

import com.spr26.weatheralert.repository.DriverLocationHistoryRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class DataArchivalService {

    private static final Logger log = LoggerFactory.getLogger(DataArchivalService.class);

    private final DriverLocationHistoryRepository locationHistoryRepository;

    public DataArchivalService(DriverLocationHistoryRepository locationHistoryRepository) {
        this.locationHistoryRepository = locationHistoryRepository;
    }

    /**
     * Clean up location history older than 30 days.
     * Runs every day at 2 AM.
     */
    @Scheduled(cron = "0 0 2 * * *")
    public void archiveOldLocationData() {
        Instant thirtyDaysAgo = Instant.now().minus(30, ChronoUnit.DAYS);
        int deleted = locationHistoryRepository.deleteOlderThan(thirtyDaysAgo);
        log.info("Archived {} old driver location records", deleted);
    }
}
