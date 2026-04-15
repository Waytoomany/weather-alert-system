package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@CrossOrigin(origins = "*", allowedHeaders = "*")
@RestController
@RequestMapping("/api")
public class UserController {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public UserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/user/account")
    public ResponseEntity<?> getAccount(@RequestParam String username) {
        Optional<User> uOpt = userRepository.findByUsername(username);
        if (uOpt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        User u = uOpt.get();
        return ResponseEntity.ok(Map.of(
                "username", u.getUsername(),
                "email", u.getEmail() != null ? u.getEmail() : "",
                "firstName", u.getFirstName() != null ? u.getFirstName() : "",
                "lastName", u.getLastName() != null ? u.getLastName() : "",
                "phoneNumber", u.getPhoneNumber() != null ? u.getPhoneNumber() : "",
                "securityQuestion", u.getSecurityQuestion() != null ? u.getSecurityQuestion() : "",
                "securityQuestionsSet", Boolean.TRUE.equals(u.getSecurityQuestionsSet())
        ));
    }

    @PostMapping("/user/account/update")
    public ResponseEntity<?> updateAccount(@RequestBody Map<String, String> req) {
        String currentUsername = req.get("username");
        String email = req.get("email");
        String firstName = req.get("firstName");
        String lastName = req.get("lastName");
        String phoneNumber = req.get("phoneNumber");
        String newUsername = req.get("newUsername");
        String password = req.get("password");
        String question = req.get("question");
        String answer = req.get("answer");

        Optional<User> uOpt = userRepository.findByUsername(currentUsername);
        if (uOpt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        User u = uOpt.get();

        if (email != null) u.setEmail(email);
        if (firstName != null) u.setFirstName(firstName);
        if (lastName != null) u.setLastName(lastName);
        if (phoneNumber != null) u.setPhoneNumber(phoneNumber);

        if (newUsername != null && !newUsername.isBlank() && !newUsername.equals(currentUsername)) {
            if (userRepository.existsByUsername(newUsername)) {
                return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Username already exists"));
            }
            u.setUsername(newUsername);
        }

        if (password != null && !password.isBlank()) {
            u.setPasswordHash(encoder.encode(password));
        }

        if (question != null && !question.isBlank()) {
            u.setSecurityQuestion(question);
        }

        if (answer != null && !answer.isBlank()) {
            u.setSecurityAnswerHash(encoder.encode(answer));
        }

        if (question != null && !question.isBlank() && answer != null && !answer.isBlank()) {
            u.setSecurityQuestionsSet(true);
        }

        u.setForcePasswordReset(false);
        userRepository.save(u);

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "username", u.getUsername(),
                "message", "Account updated successfully"
        ));
    }

    @PostMapping("/forgot-password/question")
    public ResponseEntity<?> getSecurityQuestion(@RequestBody Map<String, String> req) {
        String username = req.get("username");

        Optional<User> uOpt = userRepository.findByUsername(username);
        if (uOpt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        User u = uOpt.get();
        if (u.getSecurityQuestion() == null || u.getSecurityQuestion().isBlank()) {
            return ResponseEntity.status(400).body(Map.of("ok", false, "message", "Security question not set for this user"));
        }

        return ResponseEntity.ok(Map.of("ok", true, "question", u.getSecurityQuestion()));
    }

    @PostMapping("/forgot-password/reset")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> req) {
        String username = req.get("username");
        String answer = req.get("answer");
        String newPassword = req.get("newPassword");

        Optional<User> uOpt = userRepository.findByUsername(username);
        if (uOpt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        User u = uOpt.get();

        if (u.getSecurityAnswerHash() == null || answer == null || !encoder.matches(answer, u.getSecurityAnswerHash())) {
            return ResponseEntity.status(401).body(Map.of("ok", false, "message", "Incorrect security answer"));
        }

        u.setPasswordHash(encoder.encode(newPassword));
        u.setForcePasswordReset(false);
        userRepository.save(u);

        return ResponseEntity.ok(Map.of("ok", true, "message", "Password reset successfully"));
    }

    @PostMapping("/admin/force-reset")
    public ResponseEntity<?> forceReset(@RequestBody Map<String, String> req) {
        String username = req.get("username");
        String tempPassword = req.get("tempPassword");

        Optional<User> uOpt = userRepository.findByUsername(username);
        if (uOpt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }

        User u = uOpt.get();

        if (tempPassword == null || tempPassword.isBlank()) {
            tempPassword = "Temp@" + UUID.randomUUID().toString().substring(0, 8);
        }

        u.setPasswordHash(encoder.encode(tempPassword));
        u.setSecurityQuestion(null);
        u.setSecurityAnswerHash(null);
        u.setSecurityQuestionsSet(false);
        u.setForcePasswordReset(true);
        userRepository.save(u);

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "message", "User forced to reset password and security questions",
                "tempPassword", tempPassword
        ));
    }

    @GetMapping("/coordinator/users")
    public ResponseEntity<?> getAllUsers() {
        return ResponseEntity.ok(userRepository.findAll().stream().map(u -> Map.of(
                "id", u.getUserId() != null ? u.getUserId() : 0,
                "username", u.getUsername(),
                "role", u.getRole() != null ? u.getRole() : "driver",
                "securityQuestionsSet", Boolean.TRUE.equals(u.getSecurityQuestionsSet()),
                "forcePasswordReset", Boolean.TRUE.equals(u.getForcePasswordReset())
        )).toList());
    }

    @PostMapping("/coordinator/users")
    public ResponseEntity<?> createUser(@RequestBody User newUser) {
        if (userRepository.existsByUsername(newUser.getUsername())) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Username already exists"));
        }

        if (newUser.getPassword() != null && !newUser.getPassword().isBlank()) {
            newUser.setPasswordHash(encoder.encode(newUser.getPassword()));
        } else {
            newUser.setPasswordHash(encoder.encode("password123")); // Default password
        }

        if (newUser.getPhoneNumber() != null && !newUser.getPhoneNumber().matches("\\d{10}")) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Phone number must contain exactly 10 digits"));
        }

        if (newUser.getEmail() == null || newUser.getEmail().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Email is required"));
        }

        newUser.setSecurityQuestionsSet(false);
        newUser.setForcePasswordReset(false);
        userRepository.save(newUser);
        return ResponseEntity.ok(Map.of("ok", true, "message", "User created successfully"));
    }

    @DeleteMapping("/coordinator/users/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable Integer id) {
        if (!userRepository.existsById(id)) {
            return ResponseEntity.status(404).body(Map.of("ok", false, "message", "User not found"));
        }
        userRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("ok", true, "message", "User deleted successfully"));
    }
}