package com.ninad.wildindia.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class GeminiService {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${gemini.api.key}")
    private String apiKey;

    private static final String GEMINI_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=";

    public SpeciesInfo getSpeciesInfo(String speciesName, String locationName) {
        String prompt = buildPrompt(speciesName, locationName);
        String rawText = callGeminiApi(prompt);
        return parseSpeciesInfo(rawText);
    }

    private String buildPrompt(String speciesName, String locationName) {
        return """
                You are a wildlife expert specialising in Indian biodiversity.
                A %s was sighted in %s, India.

                Respond ONLY with a valid JSON object. No markdown. No explanation. No code fences. Just raw JSON.

                {
                  "habitat": "brief description of where this animal lives in India",
                  "conservation_status": "IUCN Red List status",
                  "population_estimate": "rough current population estimate",
                  "geographic_reason": "why does this animal live in this specific region — connect geology, climate, altitude, prey availability",
                  "interesting_fact": "one genuinely surprising fact most people do not know",
                  "best_sighting_regions": ["Indian location 1", "Indian location 2", "Indian location 3"]
                }
                """.formatted(speciesName, locationName);
    }

    private String callGeminiApi(String prompt) {
        String url = GEMINI_URL + apiKey;

        // Build the request body Gemini expects
        Map<String, Object> part = Map.of("text", prompt);
        Map<String, Object> content = Map.of("parts", List.of(part));
        Map<String, Object> requestBody = Map.of(
                "contents", List.of(content),
                "generationConfig", Map.of(
                        "temperature", 0.3,        // Lower = more factual, less creative
                        "maxOutputTokens", 1024
                )
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

        log.info("Calling Gemini API for species intelligence...");
        ResponseEntity<String> response = restTemplate.postForEntity(url, entity, String.class);

        try {
            // Gemini wraps the actual content in: candidates[0].content.parts[0].text
            JsonNode root = objectMapper.readTree(response.getBody());
            String text = root
                    .path("candidates").get(0)
                    .path("content")
                    .path("parts").get(0)
                    .path("text")
                    .asText();
            log.info("Gemini response received. Length: {} chars", text.length());
            return text;
        } catch (Exception e) {
            log.error("Failed to parse Gemini wrapper response: {}", response.getBody());
            throw new RuntimeException("Gemini API response parsing failed", e);
        }
    }

    private SpeciesInfo parseSpeciesInfo(String rawText) {
        // Despite the prompt saying no code fences, Gemini sometimes adds them anyway.
        // Strip them defensively.
        String cleaned = rawText.trim()
                .replaceAll("(?s)^```json\\s*", "")
                .replaceAll("(?s)^```\\s*", "")
                .replaceAll("\\s*```$", "")
                .trim();

        try {
            JsonNode node = objectMapper.readTree(cleaned);
            String conservationStatus = node.path("conservation_status").asText("Unknown");

            SpeciesInfo info = new SpeciesInfo();
            info.setRawJson(cleaned);
            info.setConservationStatus(conservationStatus);
            return info;

        } catch (Exception e) {
            // Don't crash the sighting creation — store a fallback
            log.error("Failed to parse species JSON from Gemini. Raw text was: {}", cleaned, e);
            SpeciesInfo fallback = new SpeciesInfo();
            fallback.setRawJson("{\"error\": \"AI data unavailable\"}");
            fallback.setConservationStatus("Unknown");
            return fallback;
        }
    }

    // Inner class — returned to SightingService
    @Data
    public static class SpeciesInfo {
        private String rawJson;
        private String conservationStatus;
    }
}