package com.ninad.wildindia.repository;

import com.ninad.wildindia.model.Sighting;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SightingRepository extends JpaRepository<Sighting, Long> {

    List<Sighting> findBySpeciesNameIgnoreCase(String speciesName);

    Optional<Sighting> findFirstBySpeciesNameIgnoreCaseAndAiInfoIsNotNull(String speciesName);

    @Query("SELECT COUNT(DISTINCT s.speciesName) FROM Sighting s")
    long countDistinctSpecies();

    @Query("SELECT s.locationName FROM Sighting s GROUP BY s.locationName ORDER BY COUNT(s) DESC")
    List<String> findTopLocationNames(Pageable pageable);

    Optional<Sighting> findTopByOrderByCreatedAtDesc();

    // Bounding box query — ±0.75 degrees ≈ 80km radius around click point
    @Query("""
            SELECT s FROM Sighting s
            WHERE s.latitude  BETWEEN :minLat AND :maxLat
            AND   s.longitude BETWEEN :minLng AND :maxLng
            ORDER BY s.createdAt DESC
            """)
    List<Sighting> findSightingsInBoundingBox(
            @Param("minLat") double minLat,
            @Param("maxLat") double maxLat,
            @Param("minLng") double minLng,
            @Param("maxLng") double maxLng
    );
}