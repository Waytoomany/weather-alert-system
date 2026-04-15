package com.spr26.weatheralert.repository;

import com.spr26.weatheralert.model.DriverDevice;
import com.spr26.weatheralert.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DriverDeviceRepository extends JpaRepository<DriverDevice, Long> {
    Optional<DriverDevice> findByUserAndPushToken(User user, String pushToken);
    List<DriverDevice> findByUser(User user);
}
