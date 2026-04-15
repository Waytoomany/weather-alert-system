package com.spr26.weatheralert.controller;

import com.spr26.weatheralert.model.Vehicle;
import com.spr26.weatheralert.repository.VehicleRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Optional;

import java.util.List;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {

    private final VehicleRepository vehicleRepository;

    public VehicleController(VehicleRepository vehicleRepository) {
        this.vehicleRepository = vehicleRepository;
    }


    @PostMapping
    public Vehicle createOrReplaceVehicle(@RequestBody Vehicle vehicle) {
        vehicleRepository.findByDescription(vehicle.getDescription())
                .ifPresent(existing -> {
                    vehicleRepository.delete(existing);
                    vehicleRepository.flush();
                });

        return vehicleRepository.save(vehicle);
    }
    @GetMapping("/by-user")
    public ResponseEntity<Vehicle> getVehicleByUser(@RequestParam String username) {
        return vehicleRepository.findByDescription(username)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }


}