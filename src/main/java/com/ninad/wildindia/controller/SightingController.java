package com.ninad.wildindia.controller;

import com.ninad.wildindia.dto.SightingRequest;
import com.ninad.wildindia.dto.SightingResponse;
import com.ninad.wildindia.service.SightingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sightings")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")   // Allows your frontend HTML file to call this API
public class SightingController {

    private final SightingService sightingService;

    @PostMapping
    public ResponseEntity<SightingResponse> createSighting(@RequestBody SightingRequest request) {
        SightingResponse response = sightingService.createSighting(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<SightingResponse>> getAllSightings() {
        return ResponseEntity.ok(sightingService.getAllSightings());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SightingResponse> getSightingById(@PathVariable Long id) {
        return ResponseEntity.ok(sightingService.getSightingById(id));
    }

    @GetMapping("/species/{name}")
    public ResponseEntity<List<SightingResponse>> getSightingsBySpecies(@PathVariable String name) {
        return ResponseEntity.ok(sightingService.getSightingsBySpecies(name));
    }
}