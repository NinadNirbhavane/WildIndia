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

    // ── Species Intelligence (called when a sighting is logged) ──────────────

    public SpeciesInfo getSpeciesInfo(String speciesName, String locationName) {
        String prompt = buildSpeciesPrompt(speciesName, locationName);
        String rawText = callGeminiApi(prompt);
        return parseSpeciesInfo(rawText);
    }

    private String buildSpeciesPrompt(String speciesName, String locationName) {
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

    private SpeciesInfo parseSpeciesInfo(String rawText) {
        String cleaned = cleanJson(rawText);
        try {
            JsonNode node = objectMapper.readTree(cleaned);
            String conservationStatus = node.path("conservation_status").asText("Unknown");

            SpeciesInfo info = new SpeciesInfo();
            info.setRawJson(cleaned);
            info.setConservationStatus(conservationStatus);
            return info;
        } catch (Exception e) {
            log.error("Failed to parse species JSON from Gemini. Raw: {}", cleaned, e);
            SpeciesInfo fallback = new SpeciesInfo();
            fallback.setRawJson("{\"error\": \"AI data unavailable\"}");
            fallback.setConservationStatus("Unknown");
            return fallback;
        }
    }

    @Data
    public static class SpeciesInfo {
        private String rawJson;
        private String conservationStatus;
    }

    // ── Region Intelligence (called when user clicks on the map) ─────────────

    public String getRegionInfo(String regionName, String state) {
        String prompt = buildRegionPrompt(regionName, state);
        String rawText = callGeminiApi(prompt);
        return cleanJson(rawText);
    }

    private String buildRegionPrompt(String regionName, String state) {
        return """
                You are a wildlife expert specialising in Indian biodiversity and ecology.
                The user is exploring: %s, %s, India.

                Respond ONLY with a valid JSON object. No markdown, no code fences, just raw JSON.

                {
                  "ecosystem_type": "specific ecosystem name (e.g. Tropical Dry Deciduous Forest, High Altitude Cold Desert, Mangrove Delta)",
                  "conservation_highlights": "2-3 sentences about conservation status and protected areas in this region",
                  "native_species": [
                    {
                      "name": "common name",
                      "status": "IUCN status (Least Concern/Near Threatened/Vulnerable/Endangered/Critically Endangered)",
                      "type": "Mammal/Bird/Reptile/Amphibian/Fish/Invertebrate/Plant",
                      "why_here": "one sentence connecting this species to the specific ecology of this region"
                    }
                  ],
                  "endangered_species": [
                    {
                      "name": "species name",
                      "status": "Vulnerable/Endangered/Critically Endangered",
                      "threat": "primary threat in this specific region",
                      "population": "rough estimate"
                    }
                  ],
                  "locally_extinct_species": [
                    {
                      "name": "species name",
                      "last_documented": "approximate decade or year",
                      "reason": "what caused local extinction in this region"
                    }
                  ],
                  "invasive_species": [
                    {
                      "name": "species name",
                      "origin": "geographic origin",
                      "impact": "specific ecological impact in this region"
                    }
                  ]
                }

                Include 5-8 native species, 2-4 endangered, locally extinct only if documented, invasive only if applicable.
                Be specific to this exact region. Accuracy over completeness.
                """.formatted(regionName, state);
    }

    // ── Shared utilities ─────────────────────────────────────────────────────

    private String callGeminiApi(String prompt) {
        String url = GEMINI_URL + apiKey;

        Map<String, Object> part = Map.of("text", prompt);
        Map<String, Object> content = Map.of("parts", List.of(part));
        Map<String, Object> requestBody = Map.of(
                "contents", List.of(content),
                "generationConfig", Map.of(
                        "temperature", 0.3,
                        "maxOutputTokens", 1500
                )
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

        log.info("Calling Gemini API...");
        ResponseEntity<String> response = restTemplate.postForEntity(url, entity, String.class);

        try {
            JsonNode root = objectMapper.readTree(response.getBody());
            String text = root
                    .path("candidates").get(0)
                    .path("content")
                    .path("parts").get(0)
                    .path("text")
                    .asText();
            log.info("Gemini responded. Length: {} chars", text.length());
            return text;
        } catch (Exception e) {
            log.error("Gemini wrapper parse failed. Body: {}", response.getBody());
            throw new RuntimeException("Gemini API response parsing failed", e);
        }
    }

    // Strip markdown code fences Gemini adds despite being told not to
    private String cleanJson(String rawText) {
        return rawText.trim()
                .replaceAll("(?s)^```json\\s*", "")
                .replaceAll("(?s)^```\\s*", "")
                .replaceAll("\\s*```$", "")
                .trim();
    }
}