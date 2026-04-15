package com.spr26.weatheralert.service;

import com.spr26.weatheralert.model.User;
import com.spr26.weatheralert.repository.UserRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class LoginService {

    private final UserRepository users;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public LoginService(UserRepository users) {
        this.users = users;
    }

    public User authenticate(String username, String password) {
        User u = users.findByUsername(username).orElse(null);
        if (u == null) return null;

        if (!encoder.matches(password, u.getPasswordHash())) return null;
        return u;
    }

    // ✅ add this so DevController can call loginService.hash(...)
    public String hash(String rawPassword) {
        return encoder.encode(rawPassword);
    }

    public boolean authenticateAnswer(String rawAnswer, String hashedAnswer) {
        if (rawAnswer == null || hashedAnswer == null) return false;
        return encoder.matches(rawAnswer.toLowerCase().trim(), hashedAnswer);
    }
}