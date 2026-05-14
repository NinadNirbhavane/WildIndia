package com.ninad.wildindia.service;

import com.ninad.wildindia.dto.SightingRequest;
import com.ninad.wildindia.dto.SightingResponse;
import com.ninad.wildindia.dto.StatsResponse;
import com.ninad.wildindia.model.Sighting;
import com.ninad.wildindia.repository.SightingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class SightingService {

    private final SightingRepository sightingRepository;
    private final GeminiService geminiService;

    public SightingResponse createSighting(SightingRequest request) {
        // Check if we already have AI info for this species — cache at DB level
        Optional<Sighting> existingWithAi = sightingRepository
                .findFirstBySpeciesNameIgnoreCaseAndAiInfoIsNotNull(request.getSpeciesName());

        String cachedAiInfo = existingWithAi.map(Sighting::getAiInfo).orElse(null);
        String cachedConservationStatus = existingWithAi.map(Sighting::getConservationStatus).orElse(null);

        Sighting sighting = Sighting.builder()
                .speciesName(request.getSpeciesName())
                .commonName(request.getCommonName())
                .locationName(request.getLocationName())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .sightingDate(request.getSightingDate())
                .description(request.getDescription())
                .aiInfo(cachedAiInfo)
                .conservationStatus(cachedConservationStatus)
                .build();

        Sighting saved = sightingRepository.save(sighting);

        // Only call Gemini if we have no cached AI info for this species
        if (cachedAiInfo == null) {
            try {
                GeminiService.SpeciesInfo speciesInfo = geminiService.getSpeciesInfo(
                        request.getSpeciesName(), request.getLocationName());
                saved.setAiInfo(speciesInfo.getRawJson());
                saved.setConservationStatus(speciesInfo.getConservationStatus());
                saved = sightingRepository.save(saved);
            } catch (Exception e) {
                // Don't fail the whole request if Gemini is down or rate-limited
                log.warn("Gemini call failed for species '{}': {}", request.getSpeciesName(), e.getMessage());
            }
        }

        return toResponse(saved);
    }

    public List<SightingResponse> getAllSightings() {
        return sightingRepository.findAll()
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public SightingResponse getSightingById(Long id) {
        Sighting sighting = sightingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Sighting not found with id: " + id));
        return toResponse(sighting);
    }

    public List<SightingResponse> getSightingsBySpecies(String speciesName) {
        return sightingRepository.findBySpeciesNameIgnoreCase(speciesName)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public StatsResponse getStats() {
        long total = sightingRepository.count();
        long uniqueSpecies = sightingRepository.countDistinctSpecies();

        List<String> topLocations = sightingRepository.findTopLocationNames(PageRequest.of(0, 1));
        String topLocation = topLocations.isEmpty() ? "N/A" : topLocations.get(0);

        String lastSpecies = sightingRepository.findTopByOrderByCreatedAtDesc()
                .map(Sighting::getSpeciesName)
                .orElse("N/A");

        return StatsResponse.builder()
                .totalSightings(total)
                .uniqueSpecies(uniqueSpecies)
                .topLocation(topLocation)
                .lastSightedSpecies(lastSpecies)
                .build();
    }

    // Private mapper — converts entity to response DTO
    private SightingResponse toResponse(Sighting sighting) {
        return SightingResponse.builder()
                .id(sighting.getId())
                .speciesName(sighting.getSpeciesName())
                .commonName(sighting.getCommonName())
                .locationName(sighting.getLocationName())
                .latitude(sighting.getLatitude())
                .longitude(sighting.getLongitude())
                .sightingDate(sighting.getSightingDate())
                .description(sighting.getDescription())
                .aiInfo(sighting.getAiInfo())
                .conservationStatus(sighting.getConservationStatus())
                .createdAt(sighting.getCreatedAt())
                .build();
    }
}