package com.spr26.weatheralert.config;

import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.UserRepository;
import com.spr26.weatheralert.service.LoginService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner initData(UserRepository userRepository, LoginService loginService) {
        return args -> {
            String password = "password123";

            if (!userRepository.existsByUsername("driver_demo")) {
                User driver = new User();
                driver.setUsername("driver_demo");
                driver.setEmail("driver@example.com");
                driver.setPasswordHash(loginService.hash(password));
                driver.setRole("driver");
                driver.setSecurityQuestion("What is your favorite color?");
                driver.setSecurityAnswerHash(loginService.hash("blue"));
                driver.setSecurityQuestionsSet(true);
                userRepository.save(driver);
                System.out.println("[DEBUG_LOG] Created demo driver: driver_demo / " + password);
            }

            if (!userRepository.existsByUsername("coordinator_demo")) {
                User coord = new User();
                coord.setUsername("coordinator_demo");
                coord.setEmail("coord@example.com");
                coord.setPasswordHash(loginService.hash(password));
                coord.setRole("coordinator");
                coord.setSecurityQuestion("What city were you born in?");
                coord.setSecurityAnswerHash(loginService.hash("New York"));
                coord.setSecurityQuestionsSet(true);
                userRepository.save(coord);
                System.out.println("[DEBUG_LOG] Created demo coordinator: coordinator_demo / " + password);
            }

            if (!userRepository.existsByUsername("admin")) {
                User admin = new User();
                admin.setUsername("admin");
                admin.setEmail("admin@example.com");
                admin.setPasswordHash(loginService.hash(password));
                admin.setRole("admin");
                userRepository.save(admin);
                System.out.println("[DEBUG_LOG] Created demo admin: admin / " + password);
            }
        };
    }
}
