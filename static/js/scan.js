/**
 * AgriScan - Scan Page JavaScript
 * Handles camera, image upload, and disease detection
 */

const { Utils, API, GPSManager } = window.AgriScan;

// ============================================================
// State Management
// ============================================================
let state = {
    mode: 'camera',
    stream: null,
    capturedImage: null,
    uploadedFile: null,
    isAnalyzing: false,
    gpsReady: false,
    currentPosition: null,
    facingMode: 'environment',
    lastResult: null
};

// ============================================================
// DOM Elements
// ============================================================
const elements = {
    // GPS
    gpsStatusBar: document.getElementById('gpsStatusBar'),
    gpsIcon: document.getElementById('gpsIcon'),
    gpsStatus: document.getElementById('gpsStatus'),
    latValue: document.getElementById('latValue'),
    lngValue: document.getElementById('lngValue'),
    accuracyValue: document.getElementById('accuracyValue'),
    
    // Tabs
    scanTabs: document.querySelectorAll('.scan-tab'),
    cameraMode: document.getElementById('cameraMode'),
    uploadMode: document.getElementById('uploadMode'),
    
    // Camera
    cameraPreview: document.getElementById('cameraPreview'),
    cameraCanvas: document.getElementById('cameraCanvas'),
    captureBtn: document.getElementById('captureBtn'),
    switchCamera: document.getElementById('switchCamera'),
    toggleFlash: document.getElementById('toggleFlash'),
    
    // Upload
    uploadZone: document.getElementById('uploadZone'),
    fileInput: document.getElementById('fileInput'),
    uploadPreview: document.getElementById('uploadPreview'),
    previewImage: document.getElementById('previewImage'),
    removeImage: document.getElementById('removeImage'),
    
    // Zone & Analyze
    zoneSelect: document.getElementById('zoneSelect'),
    analyzeBtn: document.getElementById('analyzeBtn'),
    
    // Results
    resultsSection: document.getElementById('resultsSection'),
    diseaseStatus: document.getElementById('diseaseStatus'),
    diseaseDetails: document.getElementById('diseaseDetails'),
    treatmentSection: document.getElementById('treatmentSection'),
    
    // Loading
    loadingOverlay: document.getElementById('loadingOverlay'),
    progressBar: document.getElementById('progressBar')
};

// ============================================================
// Initialization
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    initGPS();
    initTabs();
    initCamera();
    initUpload();
    initZoneSelect();
    checkURLParams();
});

// ============================================================
// GPS Functions
// ============================================================
function initGPS() {
    if (!GPSManager.init()) {
        elements.gpsStatus.textContent = 'GPS not supported';
        elements.gpsIcon.style.color = 'var(--danger)';
        return;
    }
    
    // Start watching position
    GPSManager.startWatching((position) => {
        state.currentPosition = position;
        state.gpsReady = true;
        updateGPSDisplay(position);
    });
    
    // Get initial position
    GPSManager.getCurrentPosition()
        .then((position) => {
            state.currentPosition = position;
            state.gpsReady = true;
            updateGPSDisplay(position);
        })
        .catch((error) => {
            console.error('GPS error:', error);
            elements.gpsStatus.textContent = 'GPS unavailable';
            elements.gpsIcon.style.color = 'var(--danger)';
        });
}

function updateGPSDisplay(position) {
    const { latitude, longitude, accuracy } = position.coords;
    
    elements.gpsIcon.style.color = 'var(--success)';
    elements.gpsIcon.classList.add('active');
    elements.gpsStatus.textContent = 'GPS Active';
    elements.latValue.textContent = latitude.toFixed(6);
    elements.lngValue.textContent = longitude.toFixed(6);
    elements.accuracyValue.textContent = accuracy.toFixed(1);
    
    elements.gpsStatusBar.querySelector('.gps-indicator').classList.add('active');
}

// ============================================================
// Tab Navigation
// ============================================================
function initTabs() {
    elements.scanTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const mode = tab.dataset.mode;
            switchMode(mode);
        });
    });
}

function switchMode(mode) {
    state.mode = mode;
    
    // Update tabs
    elements.scanTabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.mode === mode);
    });
    
    // Show/hide modes
    if (mode === 'camera') {
        elements.cameraMode.style.display = 'block';
        elements.uploadMode.style.display = 'none';
        startCamera();
    } else {
        elements.cameraMode.style.display = 'none';
        elements.uploadMode.style.display = 'block';
        stopCamera();
    }
    
    // Reset captured/uploaded image
    state.capturedImage = null;
    state.uploadedFile = null;
    updateAnalyzeButton();
}

// ============================================================
// Camera Functions
// ============================================================
async function initCamera() {
    elements.captureBtn.addEventListener('click', captureImage);
    elements.switchCamera.addEventListener('click', switchCamera);
    elements.toggleFlash.addEventListener('click', toggleFlash);
    
    // Start camera if in camera mode
    if (state.mode === 'camera') {
        await startCamera();
    }
}

async function startCamera() {
    try {
        // Stop any existing stream
        stopCamera();
        
        const constraints = {
            video: {
                facingMode: state.facingMode,
                width: { ideal: 1920 },
                height: { ideal: 1080 }
            }
        };
        
        state.stream = await navigator.mediaDevices.getUserMedia(constraints);
        elements.cameraPreview.srcObject = state.stream;
        
    } catch (error) {
        console.error('Camera error:', error);
        Utils.showToast('Unable to access camera. Please check permissions.', 'error');
    }
}

function stopCamera() {
    if (state.stream) {
        state.stream.getTracks().forEach(track => track.stop());
        state.stream = null;
    }
}

async function switchCamera() {
    state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
    await startCamera();
}

function toggleFlash() {
    if (state.stream) {
        const track = state.stream.getVideoTracks()[0];
        const capabilities = track.getCapabilities();
        
        if (capabilities.torch) {
            const settings = track.getSettings();
            track.applyConstraints({
                advanced: [{ torch: !settings.torch }]
            }).then(() => {
                elements.toggleFlash.classList.toggle('active');
            }).catch(err => {
                console.error('Flash error:', err);
            });
        } else {
            Utils.showToast('Flash not available on this device', 'info');
        }
    }
}

function captureImage() {
    const canvas = elements.cameraCanvas;
    const video = elements.cameraPreview;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    
    state.capturedImage = canvas.toDataURL('image/jpeg', 0.9);
    
    Utils.showToast('Image captured!', 'success');
    updateAnalyzeButton();
}

// ============================================================
// Upload Functions
// ============================================================
function initUpload() {
    // Click to upload
    elements.uploadZone.addEventListener('click', () => {
        elements.fileInput.click();
    });
    
    // File input change
    elements.fileInput.addEventListener('change', handleFileSelect);
    
    // Drag and drop
    elements.uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.uploadZone.classList.add('dragover');
    });
    
    elements.uploadZone.addEventListener('dragleave', () => {
        elements.uploadZone.classList.remove('dragover');
    });
    
    elements.uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        elements.uploadZone.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });
    
    // Remove image
    elements.removeImage.addEventListener('click', removeUploadedImage);
}

function handleFileSelect(e) {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
}

function handleFile(file) {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
        Utils.showToast('Please upload a valid image (JPG, PNG, WEBP)', 'error');
        return;
    }
    
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
        Utils.showToast('Image too large. Maximum size is 10MB', 'error');
        return;
    }
    
    state.uploadedFile = file;
    
    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
        elements.previewImage.src = e.target.result;
        elements.uploadZone.style.display = 'none';
        elements.uploadPreview.style.display = 'flex';
    };
    reader.readAsDataURL(file);
    
    updateAnalyzeButton();
}

function removeUploadedImage() {
    state.uploadedFile = null;
    elements.fileInput.value = '';
    elements.uploadZone.style.display = 'flex';
    elements.uploadPreview.style.display = 'none';
    updateAnalyzeButton();
}

// ============================================================
// Zone Selection
// ============================================================
async function initZoneSelect() {
    try {
        const response = await API.get('/api/zones');
        const zones = response.zones || [];
        
        zones.forEach(zone => {
            const option = document.createElement('option');
            option.value = zone.zone_id;
            option.textContent = `${zone.zone_id} - ${zone.name || zone.current_crop}`;
            elements.zoneSelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading zones:', error);
    }
}

function checkURLParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const zoneId = urlParams.get('zone');
    
    if (zoneId && elements.zoneSelect) {
        elements.zoneSelect.value = zoneId;
    }
}

// ============================================================
// Analyze Functions
// ============================================================
function updateAnalyzeButton() {
    const hasImage = state.capturedImage || state.uploadedFile;
    elements.analyzeBtn.disabled = !hasImage;
}

elements.analyzeBtn.addEventListener('click', analyzeImage);

async function analyzeImage() {
    if (state.isAnalyzing) return;
    
    state.isAnalyzing = true;
    showLoading();
    
    try {
        let result;
        
        if (state.mode === 'camera' && state.capturedImage) {
            // Send base64 image
            result = await API.post('/api/detect-disease', {
                image_base64: state.capturedImage,
                latitude: state.currentPosition?.coords.latitude,
                longitude: state.currentPosition?.coords.longitude,
                zone_id: elements.zoneSelect.value || null
            });
        } else if (state.uploadedFile) {
            // Send as form data
            const formData = new FormData();
            formData.append('image', state.uploadedFile);
            if (state.currentPosition) {
                formData.append('latitude', state.currentPosition.coords.latitude);
                formData.append('longitude', state.currentPosition.coords.longitude);
            }
            if (elements.zoneSelect.value) {
                formData.append('zone_id', elements.zoneSelect.value);
            }
            
            result = await API.postFormData('/api/detect-disease', formData);
        }
        
        if (result && result.success) {
            state.lastResult = result;
            displayResults(result);
        } else {
            throw new Error(result?.error || 'Analysis failed');
        }
        
    } catch (error) {
        console.error('Analysis error:', error);
        Utils.showToast('Error analyzing image. Please try again.', 'error');
    } finally {
        state.isAnalyzing = false;
        hideLoading();
    }
}

// ============================================================
// Results Display
// ============================================================
function displayResults(result) {
    const disease = result.disease;
    const isHealthy = result.disease_key === 'healthy';
    
    // Disease Status
    elements.diseaseStatus.innerHTML = `
        <div class="disease-status ${isHealthy ? 'healthy' : 'infected'}">
            <div class="status-icon">
                <i class="fas fa-${isHealthy ? 'check-circle' : 'exclamation-triangle'}"></i>
            </div>
            <div class="status-info">
                <h3>${disease.name}</h3>
                <p class="confidence">Confidence: ${result.confidence}%</p>
                ${disease.scientific_name ? `<p class="scientific-name"><em>${disease.scientific_name}</em></p>` : ''}
            </div>
        </div>
    `;
    
    // Disease Details
    let detailsHTML = '';
    
    if (result.analysis_notes) {
        detailsHTML += `
            <div class="detail-item">
                <h4>Analysis Notes</h4>
                <p>${result.analysis_notes}</p>
            </div>
        `;
    }
    
    if (disease.symptoms) {
        detailsHTML += `
            <div class="detail-item">
                <h4>Symptoms</h4>
                <p>${disease.symptoms}</p>
            </div>
        `;
    }
    
    if (disease.severity && disease.severity !== 'none') {
        detailsHTML += `
            <div class="detail-item">
                <h4>Severity</h4>
                <p class="severity-${disease.severity}">${Utils.capitalize(disease.severity)}</p>
            </div>
        `;
    }
    
    if (result.location.zone_id) {
        detailsHTML += `
            <div class="detail-item">
                <h4>Zone</h4>
                <p>${result.location.zone_id}</p>
            </div>
        `;
    }
    
    elements.diseaseDetails.innerHTML = detailsHTML;
    
    // Treatment Recommendations
    elements.treatmentSection.innerHTML = createTreatmentHTML(disease);
    
    // Show results section
    elements.resultsSection.style.display = 'block';
    elements.resultsSection.scrollIntoView({ behavior: 'smooth' });
    
    // Initialize treatment tabs
    initTreatmentTabs();
}

function createTreatmentHTML(disease) {
    const chemical = disease.chemical_treatment;
    const organic = disease.organic_treatment;
    
    return `
        <h3><i class="fas fa-medkit"></i> Treatment Recommendations</h3>
        
        <div class="treatment-tabs">
            <button class="treatment-tab active" data-treatment="chemical">
                <i class="fas fa-flask"></i> Chemical
            </button>
            <button class="treatment-tab" data-treatment="organic">
                <i class="fas fa-leaf"></i> Organic
            </button>
        </div>
        
        <div class="treatment-content" id="chemicalTreatment">
            <div class="treatment-info">
                <h4><i class="fas fa-prescription-bottle"></i> Recommended Fertilizers/Fungicides</h4>
                <ul class="treatment-list">
                    ${chemical.fertilizers.map(f => `<li>${f}</li>`).join('')}
                </ul>
            </div>
            ${chemical.dosage ? `
                <div class="treatment-info">
                    <h4><i class="fas fa-balance-scale"></i> Dosage</h4>
                    <p>${chemical.dosage}</p>
                </div>
            ` : ''}
            ${chemical.application ? `
                <div class="treatment-info">
                    <h4><i class="fas fa-spray-can"></i> Application</h4>
                    <p>${chemical.application}</p>
                </div>
            ` : ''}
        </div>
        
        <div class="treatment-content" id="organicTreatment" style="display: none;">
            <div class="treatment-info">
                <h4><i class="fas fa-seedling"></i> Organic Methods</h4>
                <ul class="treatment-list">
                    ${organic.methods.map(m => `<li>${m}</li>`).join('')}
                </ul>
            </div>
            ${organic.natural_predators && organic.natural_predators.length > 0 ? `
                <div class="treatment-info">
                    <h4><i class="fas fa-bug"></i> Natural Predators</h4>
                    <ul class="treatment-list">
                        ${organic.natural_predators.map(p => `<li>${p}</li>`).join('')}
                    </ul>
                </div>
            ` : ''}
            ${organic.cultural_practices && organic.cultural_practices.length > 0 ? `
                <div class="treatment-info">
                    <h4><i class="fas fa-hand-holding-seedling"></i> Cultural Practices</h4>
                    <ul class="treatment-list">
                        ${organic.cultural_practices.map(p => `<li>${p}</li>`).join('')}
                    </ul>
                </div>
            ` : ''}
        </div>
        
        ${disease.best_recommendation ? `
            <div class="best-recommendation">
                <h4><i class="fas fa-star"></i> Best Recommendation</h4>
                <p>${disease.best_recommendation}</p>
            </div>
        ` : ''}
    `;
}

function initTreatmentTabs() {
    const tabs = document.querySelectorAll('.treatment-tab');
    const chemicalContent = document.getElementById('chemicalTreatment');
    const organicContent = document.getElementById('organicTreatment');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            if (tab.dataset.treatment === 'chemical') {
                chemicalContent.style.display = 'block';
                organicContent.style.display = 'none';
            } else {
                chemicalContent.style.display = 'none';
                organicContent.style.display = 'block';
            }
        });
    });
}

// ============================================================
// Loading Overlay
// ============================================================
function showLoading() {
    elements.loadingOverlay.style.display = 'flex';
    elements.progressBar.style.animation = 'none';
    elements.progressBar.offsetHeight; // Trigger reflow
    elements.progressBar.style.animation = 'progress 2s ease-out forwards';
}

function hideLoading() {
    elements.loadingOverlay.style.display = 'none';
}

// ============================================================
// Global Functions
// ============================================================
window.newScan = function() {
    // Reset state
    state.capturedImage = null;
    state.uploadedFile = null;
    state.lastResult = null;
    
    // Hide results
    elements.resultsSection.style.display = 'none';
    
    // Reset upload preview
    if (state.mode === 'upload') {
        removeUploadedImage();
    }
    
    updateAnalyzeButton();
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.saveToZone = async function() {
    if (!state.lastResult) return;
    
    const zoneId = elements.zoneSelect.value || state.lastResult.location.zone_id;
    
    if (!zoneId) {
        Utils.showToast('Please select a zone to save the scan', 'info');
        return;
    }
    
    try {
        await API.post(`/api/zones/${zoneId}/update-status`, {
            status: state.lastResult.status
        });
        
        Utils.showToast('Scan saved to zone successfully!', 'success');
    } catch (error) {
        console.error('Error saving to zone:', error);
        Utils.showToast('Error saving to zone', 'error');
    }
};

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    stopCamera();
    GPSManager.stopWatching();
});
