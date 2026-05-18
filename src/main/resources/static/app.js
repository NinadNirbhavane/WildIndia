// ── Constants ───────────────────────────────────────────────────────────────
const API_BASE = '/api';

// ── Map Initialization ───────────────────────────────────────────────────────
const map = L.map('map').setView([22.5, 82.0], 5);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 18
}).addTo(map);

const wildMarker = L.divIcon({
    className: '',
    html: `<div style="
        width:28px;height:28px;background:#E76F51;
        border:3px solid #fff;border-radius:50% 50% 50% 0;
        transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [28, 28], iconAnchor: [14, 28], popupAnchor: [0, -30]
});

// ── Sightings State ──────────────────────────────────────────────────────────
let markers = [];

// ── Load and Render Sightings ────────────────────────────────────────────────
async function loadSightings() {
    try {
        const res = await fetch(`${API_BASE}/sightings`);
        const sightings = await res.json();

        markers.forEach(m => map.removeLayer(m));
        markers = [];

        sightings.forEach(s => {
            if (s.latitude && s.longitude) {
                const marker = L.marker([s.latitude, s.longitude], { icon: wildMarker }).addTo(map);
                marker.bindPopup(buildPopupContent(s), { maxWidth: 320, minWidth: 260 });
                markers.push(marker);
            }
        });
    } catch (err) {
        console.error('Failed to load sightings:', err);
    }
}

function buildPopupContent(sighting) {
    const date = sighting.sightingDate
        ? new Date(sighting.sightingDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
        : 'Unknown date';

    let aiSection = '';
    if (sighting.aiInfo) {
        try {
            const ai = JSON.parse(sighting.aiInfo);
            const regions = Array.isArray(ai.best_sighting_regions)
                ? ai.best_sighting_regions.map(r => `<span class="popup-ai-region-tag">${r}</span>`).join('')
                : '';
            aiSection = `
                <div class="popup-ai-section">
                    <div class="popup-ai-title">🔬 Species Intelligence</div>
                    ${ai.habitat ? `<div class="popup-ai-field"><div class="popup-ai-label">Habitat</div><div class="popup-ai-value">${ai.habitat}</div></div>` : ''}
                    ${ai.geographic_reason ? `<div class="popup-ai-field"><div class="popup-ai-label">Why Here?</div><div class="popup-ai-value">${ai.geographic_reason}</div></div>` : ''}
                    ${ai.population_estimate ? `<div class="popup-ai-field"><div class="popup-ai-label">Population</div><div class="popup-ai-value">${ai.population_estimate}</div></div>` : ''}
                    ${ai.interesting_fact ? `<div class="popup-ai-field"><div class="popup-ai-label">Surprising Fact</div><div class="popup-ai-value">${ai.interesting_fact}</div></div>` : ''}
                    ${regions ? `<div class="popup-ai-field"><div class="popup-ai-label">Best Sighting Regions</div><div class="popup-ai-regions">${regions}</div></div>` : ''}
                </div>`;
        } catch {
            aiSection = `<div class="popup-ai-section"><div class="popup-no-ai">AI info unavailable</div></div>`;
        }
    }

    return `<div class="popup-card">
        <div class="popup-species">${sighting.speciesName}</div>
        ${sighting.commonName ? `<div class="popup-common">${sighting.commonName}</div>` : ''}
        <div class="popup-meta">
            <span class="popup-tag tag-location">📍 ${sighting.locationName}</span>
            <span class="popup-tag tag-date">📅 ${date}</span>
            ${sighting.conservationStatus && sighting.conservationStatus !== 'Unknown'
                ? `<span class="popup-tag tag-status">⚠️ ${sighting.conservationStatus}</span>` : ''}
        </div>
        ${sighting.description ? `<div class="popup-description">"${sighting.description}"</div>` : ''}
        ${aiSection}
    </div>`;
}

// ── MAP CLICK → EXPLORE REGION ───────────────────────────────────────────────
map.on('click', async (e) => {
    const { lat, lng } = e.latlng;
    openExploreModal(lat, lng);
});

async function openExploreModal(lat, lng) {
    // Show overlay immediately
    const overlay = document.getElementById('exploreOverlay');
    overlay.classList.add('visible');

    // Reset to loading state
    document.getElementById('modalLoading').style.display  = 'flex';
    document.getElementById('modalContent').style.display  = 'none';
    document.getElementById('modalHighlights').textContent = '';
    document.getElementById('modalRegionName').textContent = 'Loading region...';
    document.getElementById('modalEcosystem').textContent  = '';

    try {
        const res = await fetch(`${API_BASE}/explore?lat=${lat}&lng=${lng}`);
        if (!res.ok) throw new Error(`Server ${res.status}`);
        const data = await res.json();
        renderExploreModal(data);
    } catch (err) {
        document.getElementById('modalRegionName').textContent = 'Failed to load';
        document.getElementById('modalHighlights').textContent =
            'Could not fetch region data. Is the server running?';
        document.getElementById('modalLoading').style.display = 'none';
        console.error('Explore failed:', err);
    }
}

function renderExploreModal(data) {
    // Header
    document.getElementById('modalRegionName').textContent = data.regionName || 'Unknown Region';

    // Ocean click
    if (data.isOcean) {
        document.getElementById('modalLoading').style.display = 'none';
        document.getElementById('modalContent').style.display = 'block';
        document.getElementById('modalContent').innerHTML = `
            <div class="ocean-message">
                <span class="ocean-emoji">🌊</span>
                You clicked on a water body.<br>
                Click on a landmass to explore its native wildlife.
            </div>`;
        return;
    }

    // Parse AI JSON
    let ai = {};
    try {
        ai = JSON.parse(data.aiInfo);
    } catch {
        ai = { error: 'Could not parse AI response' };
    }

    // Ecosystem badge
    if (ai.ecosystem_type) {
        document.getElementById('modalEcosystem').textContent = ai.ecosystem_type;
    }

    // Highlights
    if (ai.conservation_highlights) {
        document.getElementById('modalHighlights').textContent = ai.conservation_highlights;
    }

    // Native species grid
    document.getElementById('nativeGrid').innerHTML =
        renderNativeSpecies(ai.native_species);

    // Endangered grid
    document.getElementById('endangeredGrid').innerHTML =
        renderEndangeredSpecies(ai.endangered_species);

    // Locally extinct
    document.getElementById('extinctGrid').innerHTML =
        renderExtinctSpecies(ai.locally_extinct_species);

    // Invasive
    document.getElementById('invasiveGrid').innerHTML =
        renderInvasiveSpecies(ai.invasive_species);

    // Nearby logged sightings
    document.getElementById('nearbySightingsList').innerHTML =
        renderNearbySightings(data.nearbySightings);

    // Show content
    document.getElementById('modalLoading').style.display = 'none';
    document.getElementById('modalContent').style.display = 'block';

    // Reset to first tab
    switchTab('native', document.querySelector('.tab-btn'));
}

// ── Species Renderers ────────────────────────────────────────────────────────

function getTypeEmoji(type) {
    const map = {
        'mammal': '🦊', 'bird': '🦅', 'reptile': '🐊', 'amphibian': '🐸',
        'fish': '🐟', 'invertebrate': '🦋', 'plant': '🌿'
    };
    return map[(type || '').toLowerCase()] || '🌿';
}

function getStatusClass(status) {
    if (!status) return 'status-LC';
    const s = status.toLowerCase();
    if (s.includes('critically')) return 'status-CR';
    if (s.includes('endangered'))  return 'status-EN';
    if (s.includes('vulnerable'))  return 'status-VU';
    if (s.includes('near'))        return 'status-NT';
    if (s.includes('extinct'))     return 'status-EX';
    return 'status-LC';
}

function renderNativeSpecies(species) {
    if (!Array.isArray(species) || species.length === 0) {
        return `<div class="empty-tab">No native species data available for this region.</div>`;
    }
    return species.map(s => `
        <div class="species-card">
            <div class="species-card-top">
                <div>
                    <span class="species-emoji">${getTypeEmoji(s.type)}</span>
                    <span class="species-name">${s.name || 'Unknown'}</span>
                    <div class="species-type">${s.type || ''}</div>
                </div>
                <span class="status-badge ${getStatusClass(s.status)}">${s.status || 'LC'}</span>
            </div>
            ${s.why_here ? `<div class="species-why">${s.why_here}</div>` : ''}
        </div>`).join('');
}

function renderEndangeredSpecies(species) {
    if (!Array.isArray(species) || species.length === 0) {
        return `<div class="empty-tab">No critically endangered species data for this region.</div>`;
    }
    return species.map(s => `
        <div class="species-card">
            <div class="species-card-top">
                <div>
                    <span class="species-name">${s.name || 'Unknown'}</span>
                </div>
                <span class="status-badge ${getStatusClass(s.status)}">${s.status || 'EN'}</span>
            </div>
            ${s.threat ? `<div class="species-threat"><strong>Threat:</strong> ${s.threat}</div>` : ''}
            ${s.population ? `<div class="species-pop"><strong>Population:</strong> ${s.population}</div>` : ''}
        </div>`).join('');
}

function renderExtinctSpecies(species) {
    if (!Array.isArray(species) || species.length === 0) {
        return `<div class="empty-tab">No documented local extinctions for this region.</div>`;
    }
    return species.map(s => `
        <div class="species-card">
            <div class="species-card-top">
                <div><span class="species-name">💀 ${s.name || 'Unknown'}</span></div>
                <span class="status-badge status-EX">Locally Extinct</span>
            </div>
            ${s.last_documented ? `<div class="species-threat"><strong>Last seen:</strong> ${s.last_documented}</div>` : ''}
            ${s.reason ? `<div class="species-why">${s.reason}</div>` : ''}
        </div>`).join('');
}

function renderInvasiveSpecies(species) {
    if (!Array.isArray(species) || species.length === 0) {
        return `<div class="empty-tab">No notable invasive species recorded for this region.</div>`;
    }
    return species.map(s => `
        <div class="species-card">
            <div class="species-card-top">
                <div><span class="species-name">🚨 ${s.name || 'Unknown'}</span></div>
                <span class="status-badge status-INV">Invasive</span>
            </div>
            ${s.origin ? `<div class="species-threat"><strong>Origin:</strong> ${s.origin}</div>` : ''}
            ${s.impact ? `<div class="species-why">${s.impact}</div>` : ''}
        </div>`).join('');
}

function renderNearbySightings(sightings) {
    if (!sightings || sightings.length === 0) {
        return `<div class="nearby-empty">No sightings logged within ~80km of this point yet. Be the first to log one!</div>`;
    }
    return sightings.map(s => `
        <div class="nearby-card">
            <div>
                <div class="nearby-species">${s.speciesName}</div>
                <div class="nearby-meta">📍 ${s.locationName}
                    ${s.sightingDate ? ' · ' + new Date(s.sightingDate).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'}) : ''}
                </div>
            </div>
            ${s.conservationStatus && s.conservationStatus !== 'Unknown'
                ? `<span class="nearby-status">${s.conservationStatus}</span>` : ''}
        </div>`).join('');
}

// ── Tab Switching ────────────────────────────────────────────────────────────
function switchTab(tabName, btnEl) {
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.add('active');
    if (btnEl) btnEl.classList.add('active');
}

// ── Close Modal ──────────────────────────────────────────────────────────────
function closeExploreModal(event) {
    // If called from overlay click, only close if user clicked the overlay itself (not the modal)
    if (event && event.target !== document.getElementById('exploreOverlay')) return;
    document.getElementById('exploreOverlay').classList.remove('visible');
}

// Close on Escape key
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeExploreModal();
});

// ── Submit New Sighting ──────────────────────────────────────────────────────
async function submitSighting() {
    const btn = document.getElementById('submitBtn');
    const speciesName  = document.getElementById('speciesName').value.trim();
    const locationName = document.getElementById('locationName').value.trim();
    const latitude     = parseFloat(document.getElementById('latitude').value);
    const longitude    = parseFloat(document.getElementById('longitude').value);
    const sightingDate = document.getElementById('sightingDate').value;

    if (!speciesName || !locationName || isNaN(latitude) || isNaN(longitude) || !sightingDate) {
        showStatus('Please fill in all required fields (marked with *)', 'error');
        return;
    }
    if (latitude < 6 || latitude > 38 || longitude < 68 || longitude > 98) {
        showStatus('Coordinates seem outside India. Double-check lat/long.', 'error');
        return;
    }

    const payload = {
        speciesName, locationName,
        commonName:  document.getElementById('commonName').value.trim(),
        latitude, longitude, sightingDate,
        description: document.getElementById('description').value.trim()
    };

    btn.disabled = true;
    showStatus('Logging and calling Gemini AI... (3-5 seconds)', 'loading');

    try {
        const res = await fetch(`${API_BASE}/sightings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(`Server ${res.status}`);
        const result = await res.json();

        showStatus(`✓ ${result.speciesName} logged!`, 'success');
        clearForm();
        await loadSightings();
        await loadStats();

        if (result.latitude && result.longitude) {
            map.flyTo([result.latitude, result.longitude], 9, { duration: 1.5 });
        }
    } catch (err) {
        showStatus('Failed. Is the server running?', 'error');
        console.error(err);
    } finally {
        btn.disabled = false;
    }
}

// ── Stats ────────────────────────────────────────────────────────────────────
async function loadStats() {
    try {
        const res = await fetch(`${API_BASE}/stats`);
        const stats = await res.json();
        document.getElementById('statTotal').textContent    = stats.totalSightings;
        document.getElementById('statSpecies').textContent  = stats.uniqueSpecies;
        document.getElementById('statLocation').textContent = stats.topLocation || '—';
        document.getElementById('statLast').textContent     = stats.lastSightedSpecies || '—';
    } catch (err) { console.error('Stats failed:', err); }
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function showStatus(msg, type) {
    const el = document.getElementById('formStatus');
    el.textContent  = msg;
    el.className    = `form-status ${type}`;
}

function clearForm() {
    ['speciesName','commonName','locationName','latitude','longitude','sightingDate','description']
        .forEach(id => { document.getElementById(id).value = ''; });
}

// ── Init ─────────────────────────────────────────────────────────────────────
loadSightings();
loadStats();