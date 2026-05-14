package com.ninad.wildindia.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class StatsResponse {
    private long totalSightings;
    private long uniqueSpecies;
    private String topLocation;
    private String lastSightedSpecies;
}