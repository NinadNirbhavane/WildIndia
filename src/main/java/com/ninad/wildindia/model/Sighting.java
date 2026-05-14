package com.ninad.wildindia.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "sightings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Sighting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "species_name", nullable = false)
    private String speciesName;

    @Column(name = "common_name")
    private String commonName;

    @Column(name = "location_name", nullable = false)
    private String locationName;

    private Double latitude;

    private Double longitude;

    @Column(name = "sighting_date")
    private LocalDate sightingDate;

    @Column(columnDefinition = "TEXT")
    private String description;

    // Stored after Gemini call — raw JSON string
    @Column(name = "ai_info", columnDefinition = "TEXT")
    private String aiInfo;

    @Column(name = "conservation_status")
    private String conservationStatus;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    // Runs automatically before INSERT — no need to set this manually
    @PrePersist
    public void prePersist() {
        this.createdAt = LocalDateTime.now();
    }
}