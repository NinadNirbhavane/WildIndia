// ── Constants ───────────────────────────────────────
const API_BASE = '/api';

// ── Map Initialization ──────────────────────────────
// Center on India
const map = L.map('map').setView([22.5, 82.0], 5);

// OpenStreetMap tiles — free, no API key needed
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 18
}).addTo(map);

// Custom marker icon — orange to match the palette
const wildMarker = L.divIcon({
    className: '',
    html: `<div style="
        width: 28px; height: 28px;
        background: #E76F51;
        border: 3px solid #fff;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30]
});

// ── Sightings State ─────────────────────────────────
let markers = [];

// ── Load Sightings ──────────────────────────────────
async function loadSightings() {
    try {
        const response = await fetch(`${API_BASE}/sightings`);
        const sightings = await response.json();

        // Clear existing markers
        markers.forEach(m => map.removeLayer(m));
        markers = [];

        sightings.forEach(sighting => {
            if (sighting.latitude && sighting.longitude) {
                const marker = L.marker(
                    [sighting.latitude, sighting.longitude],
                    { icon: wildMarker }
                ).addTo(map);

                marker.bindPopup(buildPopupContent(sighting), {
                    maxWidth: 320,
                    minWidth: 260
                });

                markers.push(marker);
            }
        });
    } catch (err) {
        console.error('Failed to load sightings:', err);
    }
}

// ── Build Popup HTML ────────────────────────────────
function buildPopupContent(sighting) {
    const date = sighting.sightingDate
        ? new Date(sighting.sightingDate).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric'
          })
        : 'Unknown date';

    let aiSection = '';

    if (sighting.aiInfo) {
        try {
            const ai = JSON.parse(sighting.aiInfo);

            const regions = Array.isArray(ai.best_sighting_regions)
                ? ai.best_sighting_regions.map(r =>
                    `<span class="popup-ai-region-tag">${r}</span>`
                  ).join('')
                : '';

            aiSection = `
                <div class="popup-ai-section">
                    <div class="popup-ai-title">🔬 Species Intelligence</div>

                    ${ai.habitat ? `
                    <div class="popup-ai-field">
                        <div class="popup-ai-label">Habitat</div>
                        <div class="popup-ai-value">${ai.habitat}</div>
                    </div>` : ''}

                    ${ai.geographic_reason ? `
                    <div class="popup-ai-field">
                        <div class="popup-ai-label">Why Here?</div>
                        <div class="popup-ai-value">${ai.geographic_reason}</div>
                    </div>` : ''}

                    ${ai.population_estimate ? `
                    <div class="popup-ai-field">
                        <div class="popup-ai-label">Population</div>
                        <div class="popup-ai-value">${ai.population_estimate}</div>
                    </div>` : ''}

                    ${ai.interesting_fact ? `
                    <div class="popup-ai-field">
                        <div class="popup-ai-label">Surprising Fact</div>
                        <div class="popup-ai-value">${ai.interesting_fact}</div>
                    </div>` : ''}

                    ${regions ? `
                    <div class="popup-ai-field">
                        <div class="popup-ai-label">Best Sighting Regions</div>
                        <div class="popup-ai-regions">${regions}</div>
                    </div>` : ''}
                </div>
            `;
        } catch (e) {
            aiSection = `<div class="popup-ai-section">
                <div class="popup-no-ai">AI info not available</div>
            </div>`;
        }
    } else {
        aiSection = `<div class="popup-ai-section">
            <div class="popup-no-ai">Species intelligence loading...</div>
        </div>`;
    }

    return `
        <div class="popup-card">
            <div class="popup-species">${sighting.speciesName}</div>
            ${sighting.commonName ? `<div class="popup-common">${sighting.commonName}</div>` : ''}

            <div class="popup-meta">
                <span class="popup-tag tag-location">📍 ${sighting.locationName}</span>
                <span class="popup-tag tag-date">📅 ${date}</span>
                ${sighting.conservationStatus && sighting.conservationStatus !== 'Unknown'
                    ? `<span class="popup-tag tag-status">⚠️ ${sighting.conservationStatus}</span>`
                    : ''}
            </div>

            ${sighting.description
                ? `<div class="popup-description">"${sighting.description}"</div>`
                : ''}

            ${aiSection}
        </div>
    `;
}

// ── Submit New Sighting ─────────────────────────────
async function submitSighting() {
    const btn = document.getElementById('submitBtn');
    const statusEl = document.getElementById('formStatus');

    const speciesName = document.getElementById('speciesName').value.trim();
    const locationName = document.getElementById('locationName').value.trim();
    const latitude = parseFloat(document.getElementById('latitude').value);
    const longitude = parseFloat(document.getElementById('longitude').value);
    const sightingDate = document.getElementById('sightingDate').value;

    // Basic validation
    if (!speciesName || !locationName || isNaN(latitude) || isNaN(longitude) || !sightingDate) {
        showStatus('Please fill in all required fields (marked with *)', 'error');
        return;
    }

    if (latitude < 6 || latitude > 38 || longitude < 68 || longitude > 98) {
        showStatus('Coordinates seem outside India. Double-check latitude/longitude.', 'error');
        return;
    }

    const payload = {
        speciesName,
        commonName: document.getElementById('commonName').value.trim(),
        locationName,
        latitude,
        longitude,
        sightingDate,
        description: document.getElementById('description').value.trim()
    };

    btn.disabled = true;
    showStatus('Logging sighting and calling Gemini AI... (may take 3-5 seconds)', 'loading');

    try {
        const response = await fetch(`${API_BASE}/sightings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
        }

        const result = await response.json();

        showStatus(`✓ ${result.speciesName} logged successfully!`, 'success');
        clearForm();

        // Reload map markers and stats
        await loadSightings();
        await loadStats();

        // Pan to the new sighting
        if (result.latitude && result.longitude) {
            map.flyTo([result.latitude, result.longitude], 9, { duration: 1.5 });
        }

    } catch (err) {
        showStatus('Failed to log sighting. Is the server running?', 'error');
        console.error(err);
    } finally {
        btn.disabled = false;
    }
}

// ── Load Stats ──────────────────────────────────────
async function loadStats() {
    try {
        const response = await fetch(`${API_BASE}/stats`);
        const stats = await response.json();

        document.getElementById('statTotal').textContent = stats.totalSightings;
        document.getElementById('statSpecies').textContent = stats.uniqueSpecies;
        document.getElementById('statLocation').textContent = stats.topLocation || '—';
        document.getElementById('statLast').textContent = stats.lastSightedSpecies || '—';
    } catch (err) {
        console.error('Failed to load stats:', err);
    }
}

// ── Helpers ─────────────────────────────────────────
function showStatus(message, type) {
    const el = document.getElementById('formStatus');
    el.textContent = message;
    el.className = `form-status ${type}`;
}

function clearForm() {
    ['speciesName', 'commonName', 'locationName', 'latitude', 'longitude',
     'sightingDate', 'description'].forEach(id => {
        document.getElementById(id).value = '';
    });
}

// ── Initialize ───────────────────────────────────────
loadSightings();
loadStats();