package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.service.LoginService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/dev")
public class DevController {

    private final LoginService loginService;

    public DevController(LoginService loginService) {
        this.loginService = loginService;
    }

    @GetMapping("/hash")
    public Map<String, String> hash(@RequestParam String password) {
        return Map.of(
                "password", password,
                "bcrypt", loginService.hash(password)
        );
    }
}