/**
 * AgriScan - Zones Page JavaScript
 * Handles zone management and GPS-based zone creation
 */

const { Utils, API, GPSManager } = window.AgriScan;
const QRCode = window.QRCode; // Declare QRCode variable

// ============================================================
// State
// ============================================================
let state = {
    zones: [],
    isTracking: false,
    trackingPoints: [],
    currentZone: null
};

// ============================================================
// DOM Elements
// ============================================================
const elements = {
    zonesGrid: document.getElementById('zonesGrid'),
    createZoneBtn: document.getElementById('createZoneBtn'),
    gpsZoneCard: document.getElementById('gpsZoneCard'),
    
    // GPS Zone Creation
    gpsTrackingStatus: document.getElementById('gpsTrackingStatus'),
    pointsCount: document.getElementById('pointsCount'),
    currentLat: document.getElementById('currentLat'),
    currentLng: document.getElementById('currentLng'),
    zoneName: document.getElementById('zoneName'),
    zoneCrop: document.getElementById('zoneCrop'),
    zoneSoil: document.getElementById('zoneSoil'),
    startTrackingBtn: document.getElementById('startTrackingBtn'),
    finishZoneBtn: document.getElementById('finishZoneBtn'),
    
    // Modals
    zoneDetailModal: document.getElementById('zoneDetailModal'),
    zoneDetailTitle: document.getElementById('zoneDetailTitle'),
    zoneDetailBody: document.getElementById('zoneDetailBody'),
    qrModal: document.getElementById('qrModal'),
    qrCodeCanvas: document.getElementById('qrCodeCanvas'),
    qrZoneId: document.getElementById('qrZoneId')
};

// ============================================================
// Initialization
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    loadZones();
    initGPSZoneCreation();
});

// ============================================================
// Load Zones
// ============================================================
async function loadZones() {
    try {
        const response = await API.get('/api/zones');
        state.zones = response.zones || [];
        renderZonesGrid(state.zones);
    } catch (error) {
        console.error('Error loading zones:', error);
        Utils.showToast('Error loading zones', 'error');
    }
}

// ============================================================
// Render Zones Grid
// ============================================================
function renderZonesGrid(zones) {
    if (zones.length === 0) {
        elements.zonesGrid.innerHTML = `
            <div class="no-zones-message">
                <i class="fas fa-map-marked-alt"></i>
                <h3>No Zones Created</h3>
                <p>Start by creating your first farm zone using GPS tracking</p>
                <button class="btn btn-primary" onclick="showGpsZoneCard()">
                    <i class="fas fa-plus"></i> Create First Zone
                </button>
            </div>
        `;
        return;
    }
    
    elements.zonesGrid.innerHTML = zones.map(zone => `
        <div class="zone-card" data-zone="${zone.zone_id}">
            <div class="zone-card-header">
                <div class="zone-card-id">
                    <div class="zone-badge ${zone.status}">
                        ${zone.zone_id}
                    </div>
                    <div>
                        <div class="zone-name">${zone.name || `Zone ${zone.zone_id}`}</div>
                        <div class="zone-status-tag">${getStatusText(zone.status)}</div>
                    </div>
                </div>
                <i class="fas fa-${getStatusIcon(zone.status)}" style="color: var(--${getStatusColor(zone.status)})"></i>
            </div>
            <div class="zone-card-body">
                <div class="zone-info-row">
                    <span class="zone-info-label">Crop</span>
                    <span class="zone-info-value">${Utils.capitalize(zone.current_crop || '-')}</span>
                </div>
                <div class="zone-info-row">
                    <span class="zone-info-label">Soil</span>
                    <span class="zone-info-value">${Utils.capitalize(zone.soil_type || '-')}</span>
                </div>
                <div class="zone-info-row">
                    <span class="zone-info-label">Area</span>
                    <span class="zone-info-value">${Utils.formatArea(zone.area_sqm)}</span>
                </div>
                <div class="zone-info-row">
                    <span class="zone-info-label">Last Scan</span>
                    <span class="zone-info-value">${Utils.formatDate(zone.last_scan)}</span>
                </div>
            </div>
            <div class="zone-card-footer">
                <button class="btn btn-outline btn-sm" onclick="showQrCode('${zone.zone_id}')">
                    <i class="fas fa-qrcode"></i>
                </button>
                <a href="/scan?zone=${zone.zone_id}" class="btn btn-outline btn-sm">
                    <i class="fas fa-camera"></i> Scan
                </a>
                <a href="/zone/${zone.zone_id}" class="btn btn-primary btn-sm">
                    <i class="fas fa-info-circle"></i> Details
                </a>
            </div>
        </div>
    `).join('');
}

function getStatusText(status) {
    switch (status) {
        case 'green': return 'Healthy';
        case 'yellow': return 'Warning';
        case 'red': return 'Infected';
        default: return 'Unknown';
    }
}

function getStatusIcon(status) {
    switch (status) {
        case 'green': return 'check-circle';
        case 'yellow': return 'exclamation-triangle';
        case 'red': return 'times-circle';
        default: return 'question-circle';
    }
}

function getStatusColor(status) {
    switch (status) {
        case 'green': return 'success';
        case 'yellow': return 'warning';
        case 'red': return 'danger';
        default: return 'text-muted';
    }
}

// ============================================================
// GPS Zone Creation
// ============================================================
function initGPSZoneCreation() {
    elements.createZoneBtn.addEventListener('click', showGpsZoneCard);
    elements.startTrackingBtn.addEventListener('click', startTracking);
    elements.finishZoneBtn.addEventListener('click', finishZone);
    
    // Initialize GPS
    GPSManager.init();
}

window.showGpsZoneCard = function() {
    elements.gpsZoneCard.style.display = 'block';
    elements.gpsZoneCard.scrollIntoView({ behavior: 'smooth' });
    
    // Start getting GPS position
    GPSManager.startWatching((position) => {
        updateGPSDisplay(position);
    });
};

window.closeGpsCard = function() {
    elements.gpsZoneCard.style.display = 'none';
    stopTracking();
    GPSManager.stopWatching();
};

function updateGPSDisplay(position) {
    const { latitude, longitude } = position.coords;
    elements.currentLat.textContent = latitude.toFixed(6);
    elements.currentLng.textContent = longitude.toFixed(6);
}

function startTracking() {
    if (state.isTracking) {
        stopTracking();
        return;
    }
    
    state.isTracking = true;
    state.trackingPoints = [];
    
    // Update UI
    elements.startTrackingBtn.innerHTML = '<i class="fas fa-pause"></i> Pause Tracking';
    elements.startTrackingBtn.classList.add('btn-danger');
    elements.finishZoneBtn.disabled = false;
    
    // Update tracking indicator
    const indicator = elements.gpsTrackingStatus.querySelector('.tracking-indicator');
    indicator.classList.remove('inactive');
    indicator.classList.add('active');
    indicator.innerHTML = '<i class="fas fa-circle"></i><span>Tracking Active</span>';
    
    // Start collecting points
    GPSManager.startWatching((position) => {
        if (state.isTracking) {
            const point = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                accuracy: position.coords.accuracy,
                timestamp: Date.now()
            };
            
            // Only add point if it's significantly different from the last one
            const lastPoint = state.trackingPoints[state.trackingPoints.length - 1];
            if (!lastPoint || getDistance(lastPoint, point) > 2) { // 2 meters minimum
                state.trackingPoints.push(point);
                elements.pointsCount.textContent = state.trackingPoints.length;
            }
            
            updateGPSDisplay(position);
        }
    });
    
    Utils.showToast('GPS tracking started. Walk around the zone perimeter.', 'success');
}

function stopTracking() {
    state.isTracking = false;
    
    // Update UI
    elements.startTrackingBtn.innerHTML = '<i class="fas fa-play"></i> Start Tracking';
    elements.startTrackingBtn.classList.remove('btn-danger');
    
    // Update tracking indicator
    const indicator = elements.gpsTrackingStatus.querySelector('.tracking-indicator');
    indicator.classList.remove('active');
    indicator.classList.add('inactive');
    indicator.innerHTML = '<i class="fas fa-circle"></i><span>Paused</span>';
}

function getDistance(point1, point2) {
    // Haversine formula for distance between two GPS points
    const R = 6371e3; // Earth's radius in meters
    const lat1 = point1.lat * Math.PI / 180;
    const lat2 = point2.lat * Math.PI / 180;
    const deltaLat = (point2.lat - point1.lat) * Math.PI / 180;
    const deltaLng = (point2.lng - point1.lng) * Math.PI / 180;
    
    const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
              Math.cos(lat1) * Math.cos(lat2) *
              Math.sin(deltaLng/2) * Math.sin(deltaLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    
    return R * c;
}

async function finishZone() {
    if (state.trackingPoints.length < 3) {
        Utils.showToast('You need at least 3 GPS points to create a zone', 'error');
        return;
    }
    
    stopTracking();
    
    // Calculate zone properties
    const center = calculateCenter(state.trackingPoints);
    const area = calculatePolygonArea(state.trackingPoints);
    
    // Generate zone ID
    const existingIds = state.zones.map(z => z.zone_id);
    const newId = generateZoneId(existingIds);
    
    const zoneData = {
        zone_id: newId,
        name: elements.zoneName.value || `Zone ${newId}`,
        current_crop: elements.zoneCrop.value,
        soil_type: elements.zoneSoil.value,
        coordinates: state.trackingPoints,
        center: center,
        area_sqm: Math.round(area)
    };
    
    try {
        const response = await API.post('/api/zones', zoneData);
        
        if (response.success) {
            Utils.showToast(`Zone ${newId} created successfully!`, 'success');
            
            // Reset form
            elements.zoneName.value = '';
            state.trackingPoints = [];
            elements.pointsCount.textContent = '0';
            
            // Hide card and reload zones
            window.closeGpsCard(); // Use window.closeGpsCard instead of closeGpsCard
            loadZones();
        } else {
            throw new Error(response.error || 'Failed to create zone');
        }
    } catch (error) {
        console.error('Error creating zone:', error);
        Utils.showToast('Error creating zone', 'error');
    }
}

function calculateCenter(points) {
    const sum = points.reduce((acc, point) => ({
        lat: acc.lat + point.lat,
        lng: acc.lng + point.lng
    }), { lat: 0, lng: 0 });
    
    return {
        lat: sum.lat / points.length,
        lng: sum.lng / points.length
    };
}

function calculatePolygonArea(points) {
    // Shoelace formula for polygon area (in square meters)
    if (points.length < 3) return 0;
    
    let area = 0;
    const n = points.length;
    
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        // Convert to meters (approximate)
        const xi = points[i].lng * 111320 * Math.cos(points[i].lat * Math.PI / 180);
        const yi = points[i].lat * 110540;
        const xj = points[j].lng * 111320 * Math.cos(points[j].lat * Math.PI / 180);
        const yj = points[j].lat * 110540;
        
        area += xi * yj;
        area -= xj * yi;
    }
    
    return Math.abs(area / 2);
}

function generateZoneId(existingIds) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let letterIndex = 0;
    let number = 1;
    
    while (true) {
        const id = `${letters[letterIndex]}${number}`;
        if (!existingIds.includes(id)) {
            return id;
        }
        
        number++;
        if (number > 99) {
            number = 1;
            letterIndex++;
            if (letterIndex >= letters.length) {
                return `Z${Date.now().toString(36).toUpperCase()}`;
            }
        }
    }
}

// ============================================================
// QR Code Functions
// ============================================================
window.showQrCode = function(zoneId) {
    elements.qrZoneId.textContent = zoneId;
    
    // Generate QR Code
    const qrUrl = `${window.location.origin}/zone/${zoneId}`;
    
    if (typeof QRCode !== 'undefined') {
        // Clear previous QR code
        elements.qrCodeCanvas.getContext('2d').clearRect(0, 0, elements.qrCodeCanvas.width, elements.qrCodeCanvas.height);
        
        QRCode.toCanvas(elements.qrCodeCanvas, qrUrl, {
            width: 200,
            margin: 2,
            color: {
                dark: '#10b981',
                light: '#1e293b'
            }
        }, (error) => {
            if (error) console.error('QR Code error:', error);
        });
    }
    
    elements.qrModal.classList.add('active');
};

window.closeQrModal = function() {
    elements.qrModal.classList.remove('active');
};

window.downloadQR = function() {
    const canvas = elements.qrCodeCanvas;
    const link = document.createElement('a');
    link.download = `zone-${elements.qrZoneId.textContent}-qr.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    Utils.showToast('QR Code downloaded', 'success');
};

// ============================================================
// Zone Detail Modal
// ============================================================
window.openZoneDetail = async function(zoneId) {
    elements.zoneDetailTitle.textContent = `Zone ${zoneId}`;
    elements.zoneDetailBody.innerHTML = `
        <div class="loading-placeholder">
            <i class="fas fa-spinner fa-spin"></i>
            <span>Loading zone details...</span>
        </div>
    `;
    
    elements.zoneDetailModal.classList.add('active');
    
    try {
        const response = await API.get(`/api/zones/${zoneId}`);
        const zone = response.zone;
        
        elements.zoneDetailBody.innerHTML = createZoneDetailHTML(zone);
    } catch (error) {
        console.error('Error loading zone:', error);
        elements.zoneDetailBody.innerHTML = `
            <div class="error-message">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error loading zone details</p>
            </div>
        `;
    }
};

function createZoneDetailHTML(zone) {
    return `
        <div class="zone-detail-content">
            <div class="zone-status-large ${zone.status}">
                <i class="fas fa-${getStatusIcon(zone.status)}"></i>
                <span>${getStatusText(zone.status)}</span>
            </div>
            
            <div class="detail-grid">
                <div class="detail-item">
                    <label>Zone ID</label>
                    <span>${zone.zone_id}</span>
                </div>
                <div class="detail-item">
                    <label>Name</label>
                    <span>${zone.name || '-'}</span>
                </div>
                <div class="detail-item">
                    <label>Current Crop</label>
                    <span>${Utils.capitalize(zone.current_crop || '-')}</span>
                </div>
                <div class="detail-item">
                    <label>Soil Type</label>
                    <span>${Utils.capitalize(zone.soil_type || '-')}</span>
                </div>
                <div class="detail-item">
                    <label>Area</label>
                    <span>${Utils.formatArea(zone.area_sqm)}</span>
                </div>
                <div class="detail-item">
                    <label>Last Scan</label>
                    <span>${Utils.formatDate(zone.last_scan)}</span>
                </div>
            </div>
            
            <div class="detail-actions">
                <button class="btn btn-outline" onclick="showQrCode('${zone.zone_id}')">
                    <i class="fas fa-qrcode"></i> QR Code
                </button>
                <a href="/scan?zone=${zone.zone_id}" class="btn btn-primary">
                    <i class="fas fa-camera"></i> Scan Zone
                </a>
                <a href="/zone/${zone.zone_id}" class="btn btn-outline">
                    <i class="fas fa-external-link-alt"></i> Full Page
                </a>
            </div>
        </div>
    `;
}

window.closeZoneModal = function() {
    elements.zoneDetailModal.classList.remove('active');
};

// Close modals on escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (elements.qrModal.classList.contains('active')) {
            window.closeQrModal(); // Use window.closeQrModal instead of closeQrModal
        }
        if (elements.zoneDetailModal.classList.contains('active')) {
            window.closeZoneModal(); // Use window.closeZoneModal instead of closeZoneModal
        }
    }
});

// Add zone-specific styles
const zoneStyles = document.createElement('style');
zoneStyles.textContent = `
    .no-zones-message {
        grid-column: 1 / -1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 4rem 2rem;
        text-align: center;
        background: var(--bg-card);
        border: 2px dashed var(--border-color);
        border-radius: var(--radius-lg);
    }
    
    .no-zones-message i {
        font-size: 4rem;
        color: var(--primary);
        opacity: 0.5;
        margin-bottom: 1.5rem;
    }
    
    .no-zones-message h3 {
        margin-bottom: 0.5rem;
    }
    
    .no-zones-message p {
        color: var(--text-secondary);
        margin-bottom: 1.5rem;
    }
    
    .btn-danger {
        background: var(--danger) !important;
    }
    
    .zone-status-large {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        padding: 1.5rem;
        border-radius: var(--radius-md);
        font-weight: 600;
        font-size: 1.25rem;
        margin-bottom: 1.5rem;
    }
    
    .zone-status-large.green {
        background: rgba(34, 197, 94, 0.1);
        color: var(--success);
    }
    
    .zone-status-large.yellow {
        background: rgba(234, 179, 8, 0.1);
        color: var(--warning);
    }
    
    .zone-status-large.red {
        background: rgba(239, 68, 68, 0.1);
        color: var(--danger);
    }
    
    .detail-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 1rem;
        margin-bottom: 1.5rem;
    }
    
    .detail-item {
        padding: 0.75rem;
        background: var(--bg-card-hover);
        border-radius: var(--radius-md);
    }
    
    .detail-item label {
        display: block;
        font-size: 0.75rem;
        color: var(--text-muted);
        margin-bottom: 0.25rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }
    
    .detail-item span {
        font-weight: 600;
    }
    
    .detail-actions {
        display: flex;
        gap: 0.75rem;
        flex-wrap: wrap;
    }
    
    .detail-actions .btn {
        flex: 1;
        min-width: 120px;
    }
`;
document.head.appendChild(zoneStyles);
