package com.ninad.wildindia.repository;

import com.ninad.wildindia.model.Sighting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SightingRepository extends JpaRepository<Sighting, Long> {

    // For GET /api/sightings/species/{name}
    List<Sighting> findBySpeciesNameIgnoreCase(String speciesName);

    // Used to reuse cached AI info for the same species — avoids re-calling Gemini
    Optional<Sighting> findFirstBySpeciesNameIgnoreCaseAndAiInfoIsNotNull(String speciesName);

    // For stats — count unique species
    @Query("SELECT COUNT(DISTINCT s.speciesName) FROM Sighting s")
    long countDistinctSpecies();

    // For stats — top location by sighting count
    @Query("SELECT s.locationName FROM Sighting s GROUP BY s.locationName ORDER BY COUNT(s) DESC")
    List<String> findTopLocationNames(Pageable pageable);

    // For stats — most recent sighting
    Optional<Sighting> findTopByOrderByCreatedAtDesc();
}