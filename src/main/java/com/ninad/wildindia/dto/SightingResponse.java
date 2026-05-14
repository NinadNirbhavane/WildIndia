package com.ninad.wildindia.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class SightingResponse {
    private Long id;
    private String speciesName;
    private String commonName;
    private String locationName;
    private Double latitude;
    private Double longitude;
    private LocalDate sightingDate;
    private String description;
    private String aiInfo;              // Raw JSON string — frontend parses this
    private String conservationStatus;
    private LocalDateTime createdAt;
}