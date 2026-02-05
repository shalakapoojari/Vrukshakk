/**
 * AgriScan - Dashboard JavaScript
 * Handles dashboard data loading and interactions
 */

const { Utils, API } = window.AgriScan;

// ============================================================
// DOM Elements
// ============================================================
const elements = {
    // Stats
    totalZones: document.getElementById('totalZones'),
    healthyZones: document.getElementById('healthyZones'),
    warningZones: document.getElementById('warningZones'),
    infectedZones: document.getElementById('infectedZones'),
    
    // Map
    mapGrid: document.getElementById('mapGrid'),
    
    // Scans
    recentScans: document.getElementById('recentScans'),
    
    // Zones Table
    zonesTableBody: document.getElementById('zonesTableBody'),
    filterButtons: document.querySelectorAll('.filter-btn'),
    
    // Modal
    zoneModal: document.getElementById('zoneModal'),
    modalZoneTitle: document.getElementById('modalZoneTitle'),
    modalBody: document.getElementById('modalBody'),
    
    // Refresh
    refreshBtn: document.getElementById('refreshBtn')
};

// ============================================================
// State
// ============================================================
let state = {
    zones: [],
    scans: [],
    currentFilter: 'all'
};

// ============================================================
// Initialization
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    loadDashboardData();
    initFilterButtons();
    initRefreshButton();
});

// ============================================================
// Data Loading
// ============================================================
async function loadDashboardData() {
    try {
        // Load all data in parallel
        const [statsData, zonesData, scansData] = await Promise.all([
            API.get('/api/farm-stats'),
            API.get('/api/zones'),
            API.get('/api/scan-history')
        ]);
        
        // Update stats
        updateStats(statsData);
        
        // Update zones
        state.zones = zonesData.zones || [];
        renderMap(state.zones);
        renderZonesTable(state.zones);
        
        // Update scans
        state.scans = scansData.scans || [];
        renderRecentScans(state.scans);
        
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        Utils.showToast('Error loading dashboard data', 'error');
    }
}

// ============================================================
// Stats Display
// ============================================================
function updateStats(stats) {
    elements.totalZones.textContent = stats.total_zones || 0;
    elements.healthyZones.textContent = stats.healthy_zones || 0;
    elements.warningZones.textContent = stats.warning_zones || 0;
    elements.infectedZones.textContent = stats.infected_zones || 0;
}

// ============================================================
// Map Rendering
// ============================================================
function renderMap(zones) {
    if (zones.length === 0) {
        elements.mapGrid.innerHTML = `
            <div class="no-zones">
                <i class="fas fa-map-marked-alt"></i>
                <p>No zones created yet</p>
                <a href="/zones" class="btn btn-primary btn-sm">Create First Zone</a>
            </div>
        `;
        return;
    }
    
    // Calculate grid columns based on zone count
    const cols = Math.min(4, Math.ceil(Math.sqrt(zones.length)));
    elements.mapGrid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    
    elements.mapGrid.innerHTML = zones.map(zone => `
        <div class="map-zone zone-${zone.status}" 
             onclick="openZoneModal('${zone.zone_id}')"
             data-zone="${zone.zone_id}">
            <span class="zone-label">${zone.zone_id}</span>
            <span class="zone-crop">${zone.current_crop || 'Unknown'}</span>
            <i class="fas fa-${getStatusIcon(zone.status)}"></i>
        </div>
    `).join('');
}

function getStatusIcon(status) {
    switch (status) {
        case 'green': return 'check-circle';
        case 'yellow': return 'exclamation-triangle';
        case 'red': return 'times-circle';
        default: return 'question-circle';
    }
}

// ============================================================
// Recent Scans
// ============================================================
function renderRecentScans(scans) {
    if (scans.length === 0) {
        elements.recentScans.innerHTML = `
            <div class="no-scans">
                <i class="fas fa-camera"></i>
                <p>No scans recorded yet</p>
                <a href="/scan" class="btn btn-primary btn-sm">Start Scanning</a>
            </div>
        `;
        return;
    }
    
    elements.recentScans.innerHTML = scans.slice(0, 10).map(scan => `
        <div class="scan-item" onclick="openZoneModal('${scan.location?.zone_id || ''}')">
            <div class="scan-status ${scan.status || 'green'}">
                <i class="fas fa-${scan.status === 'red' ? 'times' : 'check'}"></i>
            </div>
            <div class="scan-info">
                <div class="scan-zone">${scan.location?.zone_id || 'Unknown Zone'}</div>
                <div class="scan-disease">${scan.disease?.name || 'Healthy'}</div>
            </div>
            <div class="scan-time">${Utils.formatDate(scan.timestamp)}</div>
        </div>
    `).join('');
}

// ============================================================
// Zones Table
// ============================================================
function renderZonesTable(zones) {
    const filteredZones = state.currentFilter === 'all' 
        ? zones 
        : zones.filter(z => z.status === state.currentFilter);
    
    if (filteredZones.length === 0) {
        elements.zonesTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="no-data">
                    <div class="no-zones-message">
                        <i class="fas fa-inbox"></i>
                        <p>No zones found</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    elements.zonesTableBody.innerHTML = filteredZones.map(zone => `
        <tr onclick="openZoneModal('${zone.zone_id}')" style="cursor: pointer;">
            <td><strong>${zone.zone_id}</strong></td>
            <td>${zone.current_crop || '-'}</td>
            <td>
                <span class="status-badge ${zone.status}">
                    ${Utils.capitalize(zone.status === 'green' ? 'Healthy' : zone.status === 'yellow' ? 'Warning' : 'Infected')}
                </span>
            </td>
            <td>${Utils.capitalize(zone.soil_type || '-')}</td>
            <td>${Utils.formatArea(zone.area_sqm)}</td>
            <td>${Utils.formatDate(zone.last_scan)}</td>
            <td>
                <div class="table-actions">
                    <a href="/scan?zone=${zone.zone_id}" class="btn-icon" title="Scan Zone" onclick="event.stopPropagation();">
                        <i class="fas fa-camera"></i>
                    </a>
                    <a href="/zone/${zone.zone_id}" class="btn-icon" title="View Details" onclick="event.stopPropagation();">
                        <i class="fas fa-eye"></i>
                    </a>
                </div>
            </td>
        </tr>
    `).join('');
}

// ============================================================
// Filter Buttons
// ============================================================
function initFilterButtons() {
    elements.filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            state.currentFilter = btn.dataset.filter;
            renderZonesTable(state.zones);
        });
    });
}

// ============================================================
// Refresh Button
// ============================================================
function initRefreshButton() {
    elements.refreshBtn.addEventListener('click', async () => {
        elements.refreshBtn.disabled = true;
        elements.refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Refreshing...';
        
        await loadDashboardData();
        
        elements.refreshBtn.disabled = false;
        elements.refreshBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Refresh';
        
        Utils.showToast('Dashboard refreshed', 'success');
    });
}

// ============================================================
// Zone Modal
// ============================================================
window.openZoneModal = async function(zoneId) {
    if (!zoneId) return;
    
    elements.modalZoneTitle.textContent = `Zone ${zoneId}`;
    elements.modalBody.innerHTML = `
        <div class="loading-placeholder">
            <i class="fas fa-spinner fa-spin"></i>
            <span>Loading zone details...</span>
        </div>
    `;
    
    elements.zoneModal.classList.add('active');
    
    try {
        const response = await API.get(`/api/zones/${zoneId}`);
        const zone = response.zone;
        
        elements.modalBody.innerHTML = `
            <div class="modal-zone-content">
                <div class="zone-status-display ${zone.status}">
                    <i class="fas fa-${getStatusIcon(zone.status)}"></i>
                    <span>${zone.status === 'green' ? 'Healthy' : zone.status === 'yellow' ? 'Warning' : 'Infected'}</span>
                </div>
                
                <div class="modal-info-grid">
                    <div class="modal-info-item">
                        <label>Current Crop</label>
                        <span>${zone.current_crop || '-'}</span>
                    </div>
                    <div class="modal-info-item">
                        <label>Soil Type</label>
                        <span>${Utils.capitalize(zone.soil_type || '-')}</span>
                    </div>
                    <div class="modal-info-item">
                        <label>Area</label>
                        <span>${Utils.formatArea(zone.area_sqm)}</span>
                    </div>
                    <div class="modal-info-item">
                        <label>Last Scan</label>
                        <span>${Utils.formatDate(zone.last_scan)}</span>
                    </div>
                </div>
                
                ${zone.rotation_info && Object.keys(zone.rotation_info).length > 0 ? `
                    <div class="modal-section">
                        <h4><i class="fas fa-sync-alt"></i> Crop Rotation</h4>
                        <div class="rotation-tags-small">
                            ${zone.rotation_info.good_after ? `
                                <div class="tag-group">
                                    <span class="tag-label">Good After:</span>
                                    ${zone.rotation_info.good_after.map(c => `<span class="tag good">${c}</span>`).join('')}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                ` : ''}
                
                <div class="modal-actions">
                    <a href="/scan?zone=${zoneId}" class="btn btn-primary">
                        <i class="fas fa-camera"></i> Scan Zone
                    </a>
                    <a href="/zone/${zoneId}" class="btn btn-outline">
                        <i class="fas fa-info-circle"></i> Full Details
                    </a>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Error loading zone details:', error);
        elements.modalBody.innerHTML = `
            <div class="error-message">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error loading zone details</p>
            </div>
        `;
    }
};

function closeModal() {
    elements.zoneModal.classList.remove('active');
}

// Close modal on backdrop click
elements.zoneModal.querySelector('.modal-backdrop').addEventListener('click', closeModal);

// Close modal on escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.zoneModal.classList.contains('active')) {
        closeModal();
    }
});

// ============================================================
// Quick Actions
// ============================================================
window.generateReport = function() {
    Utils.showToast('Generating farm report...', 'info');
    
    // Simulate report generation
    setTimeout(() => {
        // Create a simple text report
        const report = generateTextReport();
        downloadTextFile('farm-report.txt', report);
        Utils.showToast('Report generated successfully!', 'success');
    }, 1500);
};

window.exportData = function() {
    Utils.showToast('Exporting farm data...', 'info');
    
    // Export zones as JSON
    const exportData = {
        exportDate: new Date().toISOString(),
        zones: state.zones,
        recentScans: state.scans.slice(0, 20)
    };
    
    downloadTextFile('farm-data.json', JSON.stringify(exportData, null, 2));
    Utils.showToast('Data exported successfully!', 'success');
};

function generateTextReport() {
    const now = new Date();
    const healthyCount = state.zones.filter(z => z.status === 'green').length;
    const warningCount = state.zones.filter(z => z.status === 'yellow').length;
    const infectedCount = state.zones.filter(z => z.status === 'red').length;
    
    let report = `
AGRISCAN FARM REPORT
Generated: ${now.toLocaleString()}
=====================================

FARM OVERVIEW
-------------
Total Zones: ${state.zones.length}
Healthy Zones: ${healthyCount}
Warning Zones: ${warningCount}
Infected Zones: ${infectedCount}

ZONE DETAILS
------------
`;
    
    state.zones.forEach(zone => {
        report += `
Zone ${zone.zone_id}
  - Status: ${zone.status === 'green' ? 'Healthy' : zone.status === 'yellow' ? 'Warning' : 'Infected'}
  - Crop: ${zone.current_crop || 'Unknown'}
  - Soil: ${zone.soil_type || 'Unknown'}
  - Area: ${Utils.formatArea(zone.area_sqm)}
  - Last Scan: ${Utils.formatDate(zone.last_scan)}
`;
    });
    
    report += `
=====================================
End of Report
`;
    
    return report;
}

function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Add modal-specific styles
const modalStyles = document.createElement('style');
modalStyles.textContent = `
    .modal-zone-content {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
    }
    
    .zone-status-display {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        padding: 1rem;
        border-radius: var(--radius-md);
        font-weight: 600;
        font-size: 1.125rem;
    }
    
    .zone-status-display.green {
        background: rgba(34, 197, 94, 0.1);
        color: var(--success);
    }
    
    .zone-status-display.yellow {
        background: rgba(234, 179, 8, 0.1);
        color: var(--warning);
    }
    
    .zone-status-display.red {
        background: rgba(239, 68, 68, 0.1);
        color: var(--danger);
    }
    
    .modal-info-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 1rem;
    }
    
    .modal-info-item {
        padding: 0.75rem;
        background: var(--bg-card-hover);
        border-radius: var(--radius-md);
    }
    
    .modal-info-item label {
        display: block;
        font-size: 0.75rem;
        color: var(--text-muted);
        margin-bottom: 0.25rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }
    
    .modal-info-item span {
        font-weight: 600;
    }
    
    .modal-section {
        padding-top: 1rem;
        border-top: 1px solid var(--border-color);
    }
    
    .modal-section h4 {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0.75rem;
        font-size: 0.9375rem;
    }
    
    .modal-section h4 i {
        color: var(--primary);
    }
    
    .rotation-tags-small {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }
    
    .tag-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
    }
    
    .tag-label {
        font-size: 0.8125rem;
        color: var(--text-muted);
    }
    
    .tag {
        padding: 0.25rem 0.5rem;
        border-radius: 100px;
        font-size: 0.75rem;
        font-weight: 500;
    }
    
    .tag.good {
        background: rgba(34, 197, 94, 0.1);
        color: var(--success);
    }
    
    .modal-actions {
        display: flex;
        gap: 0.75rem;
        padding-top: 1rem;
        border-top: 1px solid var(--border-color);
    }
    
    .modal-actions .btn {
        flex: 1;
    }
    
    .no-zones, .no-scans {
        grid-column: 1 / -1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 3rem;
        color: var(--text-muted);
        text-align: center;
    }
    
    .no-zones i, .no-scans i {
        font-size: 3rem;
        margin-bottom: 1rem;
        opacity: 0.5;
    }
    
    .no-zones p, .no-scans p {
        margin-bottom: 1rem;
    }
    
    .no-data {
        text-align: center;
        padding: 2rem !important;
    }
    
    .no-zones-message {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
        color: var(--text-muted);
    }
    
    .no-zones-message i {
        font-size: 2rem;
        opacity: 0.5;
    }
    
    .table-actions {
        display: flex;
        gap: 0.5rem;
    }
    
    .error-message {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        padding: 2rem;
        color: var(--danger);
        text-align: center;
    }
    
    .error-message i {
        font-size: 2.5rem;
    }
`;
document.head.appendChild(modalStyles);
