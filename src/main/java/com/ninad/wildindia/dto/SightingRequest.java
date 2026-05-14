package com.ninad.wildindia.dto;

import lombok.Data;
import java.time.LocalDate;

@Data
public class SightingRequest {
    private String speciesName;
    private String commonName;
    private String locationName;
    private Double latitude;
    private Double longitude;
    private LocalDate sightingDate;
    private String description;
}