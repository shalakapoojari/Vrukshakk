/**
 * AgriScan - Main JavaScript
 * Common functionality across all pages
 */

// ============================================================
// API Configuration
// ============================================================
const API_BASE = '';  // Empty for same-origin requests

// ============================================================
// Utility Functions
// ============================================================
const Utils = {
    // Format date to readable string
    formatDate(dateString) {
        if (!dateString) return 'Never';
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        
        // Less than 1 minute
        if (diff < 60000) return 'Just now';
        // Less than 1 hour
        if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
        // Less than 24 hours
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
        // Less than 7 days
        if (diff < 604800000) return `${Math.floor(diff / 86400000)} days ago`;
        
        return date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
        });
    },
    
    // Format area in square meters
    formatArea(sqm) {
        if (!sqm) return '-';
        if (sqm >= 10000) {
            return `${(sqm / 10000).toFixed(2)} ha`;
        }
        return `${sqm.toLocaleString()} m²`;
    },
    
    // Capitalize first letter
    capitalize(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    },
    
    // Show toast notification
    showToast(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'times-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        
        // Add styles if not exists
        if (!document.getElementById('toast-styles')) {
            const style = document.createElement('style');
            style.id = 'toast-styles';
            style.textContent = `
                .toast {
                    position: fixed;
                    bottom: 2rem;
                    right: 2rem;
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    padding: 1rem 1.5rem;
                    background: var(--bg-card);
                    border: 1px solid var(--border-color);
                    border-radius: var(--radius-md);
                    color: var(--text-primary);
                    font-weight: 500;
                    z-index: 10000;
                    animation: slideIn 0.3s ease, slideOut 0.3s ease 2.7s;
                }
                .toast-success { border-color: var(--success); }
                .toast-success i { color: var(--success); }
                .toast-error { border-color: var(--danger); }
                .toast-error i { color: var(--danger); }
                .toast-info i { color: var(--secondary); }
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    },
    
    // Debounce function
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};

// ============================================================
// API Functions
// ============================================================
const API = {
    async get(endpoint) {
        try {
            const response = await fetch(`${API_BASE}${endpoint}`);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error(`API GET error (${endpoint}):`, error);
            throw error;
        }
    },
    
    async post(endpoint, data) {
        try {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error(`API POST error (${endpoint}):`, error);
            throw error;
        }
    },
    
    async postFormData(endpoint, formData) {
        try {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                body: formData
            });
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error(`API POST FormData error (${endpoint}):`, error);
            throw error;
        }
    }
};

// ============================================================
// GPS Manager
// ============================================================
const GPSManager = {
    watchId: null,
    currentPosition: null,
    callbacks: [],
    
    init() {
        if (!navigator.geolocation) {
            console.warn('Geolocation not supported');
            return false;
        }
        return true;
    },
    
    getCurrentPosition() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation not supported'));
                return;
            }
            
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.currentPosition = position;
                    resolve(position);
                },
                (error) => {
                    reject(error);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0
                }
            );
        });
    },
    
    startWatching(callback) {
        if (!navigator.geolocation) {
            console.warn('Geolocation not supported');
            return null;
        }
        
        this.callbacks.push(callback);
        
        if (!this.watchId) {
            this.watchId = navigator.geolocation.watchPosition(
                (position) => {
                    this.currentPosition = position;
                    this.callbacks.forEach(cb => cb(position));
                },
                (error) => {
                    console.error('GPS watch error:', error);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 1000
                }
            );
        }
        
        return this.watchId;
    },
    
    stopWatching() {
        if (this.watchId) {
            navigator.geolocation.clearWatch(this.watchId);
            this.watchId = null;
        }
        this.callbacks = [];
    },
    
    getPositionString() {
        if (!this.currentPosition) return 'No GPS data';
        const { latitude, longitude } = this.currentPosition.coords;
        return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    }
};

// ============================================================
// Navigation Toggle (Mobile)
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.querySelector('.nav-menu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
            
            // Add mobile menu styles if not exists
            if (!document.getElementById('mobile-menu-styles')) {
                const style = document.createElement('style');
                style.id = 'mobile-menu-styles';
                style.textContent = `
                    @media (max-width: 768px) {
                        .nav-menu {
                            display: none;
                            position: absolute;
                            top: 100%;
                            left: 0;
                            right: 0;
                            background: var(--bg-card);
                            border-bottom: 1px solid var(--border-color);
                            padding: 1rem;
                            flex-direction: column;
                            gap: 0.5rem;
                        }
                        .nav-menu.active {
                            display: flex;
                        }
                        .nav-link {
                            padding: 0.75rem 1rem;
                            border-radius: var(--radius-md);
                        }
                        .nav-link:hover {
                            background: var(--bg-card-hover);
                        }
                    }
                `;
                document.head.appendChild(style);
            }
        });
    }
});

// ============================================================
// Export utilities for other scripts
// ============================================================
window.AgriScan = {
    Utils,
    API,
    GPSManager
};
