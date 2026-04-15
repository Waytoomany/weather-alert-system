package com.spr26.weatheralert.repository;

import com.spr26.weatheralert.model.Alert;
import com.spr26.weatheralert.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AlertRepository extends JpaRepository<Alert, Long> {
    List<Alert> findByUserOrderByCreatedAtDesc(User user);
    List<Alert> findTop10ByOrderByCreatedAtDesc();
}
