package com.spr26.weatheralert.repository;

import com.spr26.weatheralert.model.DriverLocationHistory;
import com.spr26.weatheralert.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.repository.query.Param;
import java.time.Instant;

import java.util.List;
import java.util.Optional;

public interface DriverLocationHistoryRepository extends JpaRepository<DriverLocationHistory, Long> {

    Optional<DriverLocationHistory> findTopByUserOrderByRecordedAtDesc(User user);
    List<DriverLocationHistory> findByUserAndRecordedAtAfterOrderByRecordedAtDesc(User user, Instant after);

    @Transactional
    @Modifying
    @Query("DELETE FROM DriverLocationHistory d WHERE d.recordedAt < :expiry")
    int deleteOlderThan(@Param("expiry") Instant expiry);
}
