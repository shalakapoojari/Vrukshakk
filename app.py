"""
Smart Farm Management System - Flask Backend
Hackathon Project: Digital Twin Farm with Disease Detection
"""

from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_cors import CORS
import firebase_admin
from firebase_admin import credentials, firestore, storage
import os
import json
import uuid
from datetime import datetime
import base64
from werkzeug.utils import secure_filename
import numpy as np
from PIL import Image
import io
from config.firebase_config import initialize_firebase
initialize_firebase()


# Disease Detection Model (using TensorFlow Lite for lightweight inference)
try:
    import tflite_runtime.interpreter as tflite
except ImportError:
    import tensorflow as tf
    tflite = tf.lite

app = Flask(__name__, static_folder='static', template_folder='templates')
CORS(app)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
app.config['UPLOAD_FOLDER'] = 'uploads'

# Ensure upload folder exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# ============================================================
# FIREBASE INITIALIZATION
# ============================================================
# Initialize Firebase (you'll need to add your service account key)
def init_firebase():
    try:
        if not firebase_admin._apps:
            cred = credentials.Certificate('serviceAccountKey.json')
            firebase_admin.initialize_app(cred, {
                'storageBucket': 'vrukshak-f751b.appspot.com'  # Replace with your bucket
            })
        return firestore.client()
    except Exception as e:
        print(f"Firebase initialization error: {e}")
        print("Running in demo mode without Firebase")
        return None

db = init_firebase()

# ============================================================
# DISEASE DATABASE (Comprehensive Plant Disease Information)
# ============================================================
DISEASE_DATABASE = {
    "apple_scab": {
        "name": "Apple Scab",
        "scientific_name": "Venturia inaequalis",
        "severity": "high",
        "symptoms": "Dark, olive-green to black spots on leaves and fruit. Leaves may curl and fall early.",
        "chemical_treatment": {
            "fertilizers": ["Captan 50WP", "Mancozeb 75WP", "Myclobutanil"],
            "dosage": "2-3 kg per hectare",
            "application": "Spray every 7-10 days during wet periods"
        },
        "organic_treatment": {
            "methods": ["Neem oil spray", "Sulfur-based fungicides", "Copper spray"],
            "natural_predators": ["Trichoderma harzianum (beneficial fungus)"],
            "cultural_practices": ["Remove fallen leaves", "Prune for air circulation", "Plant resistant varieties"]
        },
        "best_recommendation": "For severe cases, use Captan alternated with Mancozeb. For organic farms, apply neem oil weekly and ensure good air circulation."
    },
    "tomato_late_blight": {
        "name": "Late Blight",
        "scientific_name": "Phytophthora infestans",
        "severity": "critical",
        "symptoms": "Water-soaked spots on leaves, white fuzzy growth underneath, brown lesions on stems and fruit.",
        "chemical_treatment": {
            "fertilizers": ["Chlorothalonil", "Metalaxyl", "Dimethomorph"],
            "dosage": "1.5-2 kg per hectare",
            "application": "Apply preventively, every 5-7 days in humid conditions"
        },
        "organic_treatment": {
            "methods": ["Copper hydroxide", "Bacillus subtilis sprays", "Potassium bicarbonate"],
            "natural_predators": ["Bacillus amyloliquefaciens"],
            "cultural_practices": ["Avoid overhead irrigation", "Remove infected plants immediately", "Rotate crops"]
        },
        "best_recommendation": "This disease spreads rapidly. Remove infected plants immediately. Use Metalaxyl for quick control or copper-based fungicides for organic management."
    },
    "rice_blast": {
        "name": "Rice Blast",
        "scientific_name": "Magnaporthe oryzae",
        "severity": "high",
        "symptoms": "Diamond-shaped lesions with gray centers on leaves, neck rot, panicle blast.",
        "chemical_treatment": {
            "fertilizers": ["Tricyclazole", "Isoprothiolane", "Carbendazim"],
            "dosage": "300-400ml per hectare",
            "application": "Spray at tillering and panicle initiation stages"
        },
        "organic_treatment": {
            "methods": ["Pseudomonas fluorescens spray", "Trichoderma viride", "Silicon fertilization"],
            "natural_predators": ["Trichoderma spp.", "Pseudomonas fluorescens"],
            "cultural_practices": ["Balanced nitrogen fertilization", "Proper water management", "Use resistant varieties"]
        },
        "best_recommendation": "Avoid excessive nitrogen. Apply Tricyclazole at first sign of infection. For organic, use silicon-rich amendments to strengthen plant resistance."
    },
    "wheat_rust": {
        "name": "Wheat Rust (Stripe/Yellow Rust)",
        "scientific_name": "Puccinia striiformis",
        "severity": "high",
        "symptoms": "Yellow-orange pustules in stripes along leaf veins, reduced grain filling.",
        "chemical_treatment": {
            "fertilizers": ["Propiconazole", "Tebuconazole", "Azoxystrobin"],
            "dosage": "500ml per hectare",
            "application": "Apply at first sign of infection, repeat after 15 days if needed"
        },
        "organic_treatment": {
            "methods": ["Sulfur dust", "Milk spray (40% solution)", "Baking soda spray"],
            "natural_predators": ["Darluca filum (hyperparasite of rust)"],
            "cultural_practices": ["Plant resistant varieties", "Early sowing", "Remove volunteer wheat"]
        },
        "best_recommendation": "Early detection is key. Apply Propiconazole immediately when pustules appear. Organic farms should use sulfur and ensure crop rotation."
    },
    "corn_leaf_blight": {
        "name": "Northern Corn Leaf Blight",
        "scientific_name": "Exserohilum turcicum",
        "severity": "medium",
        "symptoms": "Long, elliptical gray-green lesions on leaves, starting from lower leaves.",
        "chemical_treatment": {
            "fertilizers": ["Azoxystrobin", "Pyraclostrobin", "Propiconazole"],
            "dosage": "400-500ml per hectare",
            "application": "Apply at tasseling or when disease first appears"
        },
        "organic_treatment": {
            "methods": ["Bacillus subtilis", "Trichoderma applications", "Compost tea"],
            "natural_predators": ["Trichoderma harzianum"],
            "cultural_practices": ["Crop rotation with non-hosts", "Till under crop residue", "Plant resistant hybrids"]
        },
        "best_recommendation": "Most effective when treated early. Use resistant hybrids where available. Apply fungicide at tasseling for best results."
    },
    "potato_early_blight": {
        "name": "Early Blight",
        "scientific_name": "Alternaria solani",
        "severity": "medium",
        "symptoms": "Dark brown spots with concentric rings (target spots) on older leaves first.",
        "chemical_treatment": {
            "fertilizers": ["Chlorothalonil", "Mancozeb", "Azoxystrobin"],
            "dosage": "2kg per hectare",
            "application": "Begin applications before symptoms appear, repeat every 7-10 days"
        },
        "organic_treatment": {
            "methods": ["Copper fungicides", "Bacillus subtilis", "Neem oil"],
            "natural_predators": ["Trichoderma viride"],
            "cultural_practices": ["Remove infected leaves", "Mulch to prevent soil splash", "Adequate potassium fertilization"]
        },
        "best_recommendation": "Maintain plant vigor with balanced fertilization. Start preventive sprays early in the season. Remove lower infected leaves."
    },
    "grape_powdery_mildew": {
        "name": "Powdery Mildew",
        "scientific_name": "Erysiphe necator",
        "severity": "high",
        "symptoms": "White powdery coating on leaves, shoots, and berries. Berries may crack.",
        "chemical_treatment": {
            "fertilizers": ["Sulfur", "Myclobutanil", "Trifloxystrobin"],
            "dosage": "3-5kg sulfur per hectare",
            "application": "Apply from bud break to veraison, every 10-14 days"
        },
        "organic_treatment": {
            "methods": ["Sulfur dust/spray", "Potassium bicarbonate", "Milk spray (30-40%)"],
            "natural_predators": ["Ampelomyces quisqualis (hyperparasite)"],
            "cultural_practices": ["Canopy management for air flow", "Remove infected shoots", "Avoid excessive nitrogen"]
        },
        "best_recommendation": "Sulfur is highly effective and organic-approved. Apply early morning or evening to avoid leaf burn. Maintain open canopy."
    },
    "citrus_canker": {
        "name": "Citrus Canker",
        "scientific_name": "Xanthomonas citri",
        "severity": "critical",
        "symptoms": "Raised, corky lesions with water-soaked margins on leaves, stems, and fruit.",
        "chemical_treatment": {
            "fertilizers": ["Copper hydroxide", "Copper oxychloride", "Streptomycin"],
            "dosage": "2-3kg copper per hectare",
            "application": "Apply during flush periods and after storms"
        },
        "organic_treatment": {
            "methods": ["Copper-based bactericides", "Bordeaux mixture"],
            "natural_predators": ["No effective biological control"],
            "cultural_practices": ["Remove infected tissue", "Windbreaks to reduce spread", "Sanitize tools"]
        },
        "best_recommendation": "This is a quarantine disease in many regions. Report to agricultural authorities. Copper sprays are the primary control method."
    },
    "healthy": {
        "name": "Healthy Plant",
        "severity": "none",
        "symptoms": "No disease symptoms detected. Plant appears healthy.",
        "chemical_treatment": {
            "fertilizers": ["Balanced NPK fertilizer", "Micronutrient supplements"],
            "dosage": "Based on soil test recommendations",
            "application": "Follow standard fertilization schedule"
        },
        "organic_treatment": {
            "methods": ["Compost application", "Mulching", "Cover cropping"],
            "natural_predators": ["Encourage beneficial insects"],
            "cultural_practices": ["Crop rotation", "Proper irrigation", "Soil health management"]
        },
        "best_recommendation": "Continue good agricultural practices. Monitor regularly for early detection of any issues."
    }
}

# ============================================================
# CROP ROTATION DATABASE
# ============================================================
CROP_ROTATION = {
    "tomato": {
        "avoid_after": ["potato", "pepper", "eggplant", "tomato"],
        "good_after": ["legumes", "corn", "cabbage", "onion", "garlic"],
        "benefits_next": ["nitrogen-fixing crops", "deep-rooted vegetables"],
        "rotation_period": "3-4 years before replanting"
    },
    "corn": {
        "avoid_after": ["corn", "sorghum"],
        "good_after": ["soybeans", "alfalfa", "clover", "beans"],
        "benefits_next": ["wheat", "oats", "legumes"],
        "rotation_period": "2-3 years before replanting"
    },
    "wheat": {
        "avoid_after": ["wheat", "barley", "oats"],
        "good_after": ["legumes", "canola", "potatoes", "sugar beets"],
        "benefits_next": ["corn", "soybeans", "sunflower"],
        "rotation_period": "2 years before replanting"
    },
    "rice": {
        "avoid_after": ["rice"],
        "good_after": ["legumes", "vegetables", "wheat"],
        "benefits_next": ["pulses", "oilseeds", "vegetables"],
        "rotation_period": "Rice-pulse or rice-wheat rotation recommended"
    },
    "potato": {
        "avoid_after": ["tomato", "pepper", "eggplant", "potato"],
        "good_after": ["corn", "beans", "cabbage", "squash"],
        "benefits_next": ["corn", "beans", "brassicas"],
        "rotation_period": "4+ years before replanting"
    },
    "soybeans": {
        "avoid_after": ["soybeans", "other legumes"],
        "good_after": ["corn", "wheat", "small grains"],
        "benefits_next": ["corn", "wheat", "vegetables (nitrogen benefit)"],
        "rotation_period": "2 years before replanting"
    },
    "cabbage": {
        "avoid_after": ["cabbage", "broccoli", "cauliflower", "kale"],
        "good_after": ["legumes", "corn", "squash", "tomatoes"],
        "benefits_next": ["legumes", "alliums", "nightshades"],
        "rotation_period": "3-4 years before replanting brassicas"
    },
    "onion": {
        "avoid_after": ["onion", "garlic", "leeks"],
        "good_after": ["brassicas", "squash", "lettuce"],
        "benefits_next": ["brassicas", "tomatoes", "peppers"],
        "rotation_period": "3 years before replanting alliums"
    }
}

# ============================================================
# SOIL TYPES AND RECOMMENDATIONS
# ============================================================
SOIL_DATABASE = {
    "clay": {
        "characteristics": "Heavy, retains water, slow drainage, high nutrients",
        "ph_range": "6.0-7.0",
        "suitable_crops": ["rice", "wheat", "cabbage", "broccoli", "beans"],
        "amendments": ["Gypsum", "Organic matter", "Sand"],
        "irrigation": "Less frequent, deep watering"
    },
    "sandy": {
        "characteristics": "Light, fast drainage, low water retention, low nutrients",
        "ph_range": "5.5-7.0",
        "suitable_crops": ["carrots", "potatoes", "peanuts", "watermelon", "peppers"],
        "amendments": ["Compost", "Peat moss", "Vermiculite"],
        "irrigation": "Frequent, light watering"
    },
    "loamy": {
        "characteristics": "Ideal mix, good drainage and retention, nutrient-rich",
        "ph_range": "6.0-7.0",
        "suitable_crops": ["Most crops thrive", "tomatoes", "corn", "wheat", "vegetables"],
        "amendments": ["Maintain with compost", "Mulching"],
        "irrigation": "Moderate, regular schedule"
    },
    "silty": {
        "characteristics": "Smooth texture, retains moisture, fertile",
        "ph_range": "6.0-7.0",
        "suitable_crops": ["vegetables", "fruits", "grasses", "shrubs"],
        "amendments": ["Organic matter", "Avoid compaction"],
        "irrigation": "Moderate watering"
    },
    "peaty": {
        "characteristics": "High organic matter, acidic, retains moisture",
        "ph_range": "3.5-6.0",
        "suitable_crops": ["blueberries", "potatoes", "root vegetables", "legumes"],
        "amendments": ["Lime for pH adjustment", "Drainage improvement"],
        "irrigation": "Monitor moisture levels"
    }
}

# ============================================================
# SIMPLE DISEASE DETECTION (Rule-based for hackathon)
# For production, replace with actual ML model
# ============================================================
class DiseaseDetector:
    def __init__(self):
        # Color-based disease detection thresholds
        self.disease_signatures = {
            "apple_scab": {"brown_ratio": 0.15, "dark_spots": True},
            "tomato_late_blight": {"brown_ratio": 0.2, "water_spots": True},
            "potato_early_blight": {"ring_pattern": True, "brown_ratio": 0.1},
            "grape_powdery_mildew": {"white_ratio": 0.15},
            "wheat_rust": {"orange_ratio": 0.1, "yellow_ratio": 0.2},
            "corn_leaf_blight": {"gray_ratio": 0.1, "elongated_spots": True},
            "rice_blast": {"gray_center": True, "diamond_shape": True},
            "citrus_canker": {"raised_lesions": True, "corky_texture": True}
        }
    
    def analyze_image(self, image_path):
        """
        Analyze image for disease detection
        Returns disease name and confidence score
        """
        try:
            img = Image.open(image_path)
            img = img.resize((224, 224))
            img_array = np.array(img)
            
            # Calculate color ratios
            if len(img_array.shape) == 3:
                r, g, b = img_array[:,:,0], img_array[:,:,1], img_array[:,:,2]
            else:
                return "healthy", 0.7, "Grayscale image - limited analysis"
            
            # Color analysis
            total_pixels = img_array.shape[0] * img_array.shape[1]
            
            # Brown detection (disease indicator)
            brown_mask = (r > 100) & (r < 180) & (g > 50) & (g < 120) & (b < 80)
            brown_ratio = np.sum(brown_mask) / total_pixels
            
            # Yellow/Orange detection (rust diseases)
            yellow_mask = (r > 180) & (g > 150) & (b < 100)
            yellow_ratio = np.sum(yellow_mask) / total_pixels
            
            # White detection (powdery mildew)
            white_mask = (r > 200) & (g > 200) & (b > 200)
            white_ratio = np.sum(white_mask) / total_pixels
            
            # Green ratio (healthy indicator)
            green_mask = (g > r) & (g > b) & (g > 100)
            green_ratio = np.sum(green_mask) / total_pixels
            
            # Dark spots detection
            dark_mask = (r < 60) & (g < 60) & (b < 60)
            dark_ratio = np.sum(dark_mask) / total_pixels
            
            # Decision logic
            detected_disease = "healthy"
            confidence = 0.75
            analysis_notes = ""
            
            if brown_ratio > 0.2:
                if dark_ratio > 0.05:
                    detected_disease = "tomato_late_blight"
                    confidence = min(0.85, brown_ratio * 3)
                    analysis_notes = f"High brown discoloration ({brown_ratio:.1%}), dark necrotic areas detected"
                else:
                    detected_disease = "potato_early_blight"
                    confidence = min(0.80, brown_ratio * 2.5)
                    analysis_notes = f"Brown spots detected ({brown_ratio:.1%}), possible target-spot pattern"
            elif yellow_ratio > 0.15:
                detected_disease = "wheat_rust"
                confidence = min(0.82, yellow_ratio * 4)
                analysis_notes = f"Yellow-orange pustules detected ({yellow_ratio:.1%})"
            elif white_ratio > 0.2:
                detected_disease = "grape_powdery_mildew"
                confidence = min(0.80, white_ratio * 3)
                analysis_notes = f"White powdery coating detected ({white_ratio:.1%})"
            elif dark_ratio > 0.1 and brown_ratio > 0.1:
                detected_disease = "apple_scab"
                confidence = min(0.78, (dark_ratio + brown_ratio) * 2)
                analysis_notes = f"Dark olive-brown spots detected"
            elif green_ratio > 0.4:
                detected_disease = "healthy"
                confidence = min(0.90, green_ratio * 1.5)
                analysis_notes = f"Good green coloration ({green_ratio:.1%}), plant appears healthy"
            else:
                detected_disease = "healthy"
                confidence = 0.65
                analysis_notes = "No clear disease patterns detected, monitor plant"
            
            return detected_disease, confidence, analysis_notes
            
        except Exception as e:
            print(f"Error analyzing image: {e}")
            return "unknown", 0.0, f"Error: {str(e)}"

disease_detector = DiseaseDetector()

# ============================================================
# ROUTES
# ============================================================

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')

@app.route('/scan')
def scan():
    return render_template('scan.html')

@app.route('/zones')
def zones():
    return render_template('zones.html')

@app.route('/zone/<zone_id>')
def zone_detail(zone_id):
    return render_template('zone_detail.html', zone_id=zone_id)

# ============================================================
# API ENDPOINTS
# ============================================================

@app.route('/api/detect-disease', methods=['POST'])
def detect_disease():
    """
    Detect disease from uploaded image
    """
    try:
        if 'image' in request.files:
            file = request.files['image']
            if file.filename == '':
                return jsonify({'error': 'No file selected'}), 400
            
            filename = secure_filename(f"{uuid.uuid4()}_{file.filename}")
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            
        elif 'image_base64' in request.json:
            # Handle base64 image from camera
            image_data = request.json['image_base64']
            image_data = image_data.split(',')[1] if ',' in image_data else image_data
            image_bytes = base64.b64decode(image_data)
            
            filename = f"{uuid.uuid4()}.jpg"
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            
            with open(filepath, 'wb') as f:
                f.write(image_bytes)
        else:
            return jsonify({'error': 'No image provided'}), 400
        
        # Analyze image
        disease_key, confidence, notes = disease_detector.analyze_image(filepath)
        
        # Get disease information
        disease_info = DISEASE_DATABASE.get(disease_key, DISEASE_DATABASE['healthy'])
        
        # Get GPS data if provided
        latitude = request.form.get('latitude') or request.json.get('latitude')
        longitude = request.form.get('longitude') or request.json.get('longitude')
        zone_id = request.form.get('zone_id') or request.json.get('zone_id')
        
        result = {
            'success': True,
            'disease': disease_info,
            'disease_key': disease_key,
            'confidence': round(confidence * 100, 1),
            'analysis_notes': notes,
            'timestamp': datetime.now().isoformat(),
            'location': {
                'latitude': latitude,
                'longitude': longitude,
                'zone_id': zone_id
            },
            'status': 'red' if disease_key != 'healthy' else 'green',
            'image_path': filepath
        }
        
        # Save to Firebase if available
        if db:
            doc_ref = db.collection('scans').add(result)
            result['scan_id'] = doc_ref[1].id
            
            # Update zone status if zone_id provided
            if zone_id:
                update_zone_status(zone_id, result)
        
        return jsonify(result)
        
    except Exception as e:
        print(f"Error in disease detection: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/zones', methods=['GET'])
def get_zones():
    """Get all zones for the farm"""
    try:
        if db:
            zones_ref = db.collection('zones').stream()
            zones = [{**doc.to_dict(), 'id': doc.id} for doc in zones_ref]
            return jsonify({'zones': zones})
        else:
            # Demo data
            demo_zones = generate_demo_zones()
            return jsonify({'zones': demo_zones})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/zones', methods=['POST'])
def create_zone():
    """Create a new zone"""
    try:
        data = request.json
        zone_data = {
            'zone_id': data.get('zone_id', f"A{uuid.uuid4().hex[:4].upper()}"),
            'name': data.get('name', 'New Zone'),
            'coordinates': data.get('coordinates', []),
            'center': data.get('center', {}),
            'status': 'green',
            'current_crop': data.get('current_crop', 'Unknown'),
            'soil_type': data.get('soil_type', 'loamy'),
            'area_sqm': data.get('area_sqm', 0),
            'created_at': datetime.now().isoformat(),
            'last_scan': None,
            'disease_history': [],
            'soil_info': SOIL_DATABASE.get(data.get('soil_type', 'loamy'), {}),
            'qr_code': f"FARM-{data.get('zone_id', uuid.uuid4().hex[:8]).upper()}"
        }
        
        if db:
            doc_ref = db.collection('zones').add(zone_data)
            zone_data['id'] = doc_ref[1].id
        
        return jsonify({'success': True, 'zone': zone_data})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/zones/<zone_id>', methods=['GET'])
def get_zone(zone_id):
    """Get specific zone details"""
    try:
        if db:
            zone_ref = db.collection('zones').where('zone_id', '==', zone_id).stream()
            zones = [doc.to_dict() for doc in zone_ref]
            if zones:
                zone = zones[0]
                # Add crop rotation recommendations
                if zone.get('current_crop'):
                    crop_key = zone['current_crop'].lower()
                    zone['rotation_info'] = CROP_ROTATION.get(crop_key, {})
                return jsonify({'zone': zone})
        
        # Demo data
        demo_zone = generate_demo_zone(zone_id)
        return jsonify({'zone': demo_zone})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/zones/<zone_id>/update-status', methods=['POST'])
def update_zone_status_route(zone_id):
    """Update zone status"""
    try:
        data = request.json
        new_status = data.get('status', 'green')
        
        if db:
            zone_ref = db.collection('zones').where('zone_id', '==', zone_id).stream()
            for doc in zone_ref:
                doc.reference.update({
                    'status': new_status,
                    'last_updated': datetime.now().isoformat()
                })
        
        return jsonify({'success': True, 'status': new_status})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/crop-rotation/<crop>')
def get_crop_rotation(crop):
    """Get crop rotation recommendations"""
    crop_key = crop.lower()
    rotation_info = CROP_ROTATION.get(crop_key, {
        "message": "Crop not found in database",
        "general_advice": "Follow 3-4 year rotation with different plant families"
    })
    return jsonify({'crop': crop, 'rotation_info': rotation_info})

@app.route('/api/soil-info/<soil_type>')
def get_soil_info(soil_type):
    """Get soil type information"""
    soil_key = soil_type.lower()
    soil_info = SOIL_DATABASE.get(soil_key, {
        "message": "Soil type not found",
        "general_advice": "Get a professional soil test for accurate recommendations"
    })
    return jsonify({'soil_type': soil_type, 'info': soil_info})

@app.route('/api/scan-history')
def get_scan_history():
    """Get scan history"""
    try:
        if db:
            scans_ref = db.collection('scans').order_by('timestamp', direction='DESCENDING').limit(50).stream()
            scans = [{**doc.to_dict(), 'id': doc.id} for doc in scans_ref]
            return jsonify({'scans': scans})
        else:
            return jsonify({'scans': []})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/generate-qr/<zone_id>')
def generate_qr(zone_id):
    """Generate QR code data for a zone"""
    try:
        qr_data = {
            'zone_id': zone_id,
            'qr_content': f"https://yourfarm.app/zone/{zone_id}",
            'generated_at': datetime.now().isoformat()
        }
        return jsonify(qr_data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/farm-stats')
def get_farm_stats():
    """Get overall farm statistics"""
    try:
        if db:
            zones_ref = db.collection('zones').stream()
            zones = [doc.to_dict() for doc in zones_ref]
            
            stats = {
                'total_zones': len(zones),
                'healthy_zones': len([z for z in zones if z.get('status') == 'green']),
                'infected_zones': len([z for z in zones if z.get('status') == 'red']),
                'warning_zones': len([z for z in zones if z.get('status') == 'yellow']),
                'total_area': sum([z.get('area_sqm', 0) for z in zones]),
                'last_updated': datetime.now().isoformat()
            }
        else:
            stats = {
                'total_zones': 8,
                'healthy_zones': 5,
                'infected_zones': 2,
                'warning_zones': 1,
                'total_area': 50000,
                'last_updated': datetime.now().isoformat()
            }
        
        return jsonify(stats)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================================
# HELPER FUNCTIONS
# ============================================================

def update_zone_status(zone_id, scan_result):
    """Update zone status based on scan result"""
    if not db:
        return
    
    try:
        zone_ref = db.collection('zones').where('zone_id', '==', zone_id).stream()
        for doc in zone_ref:
            current_data = doc.to_dict()
            disease_history = current_data.get('disease_history', [])
            disease_history.append({
                'disease': scan_result.get('disease_key'),
                'confidence': scan_result.get('confidence'),
                'timestamp': scan_result.get('timestamp'),
                'status': scan_result.get('status')
            })
            
            doc.reference.update({
                'status': scan_result.get('status'),
                'last_scan': scan_result.get('timestamp'),
                'disease_history': disease_history[-10:]  # Keep last 10 records
            })
    except Exception as e:
        print(f"Error updating zone status: {e}")

def generate_demo_zones():
    """Generate demo zones for testing without Firebase"""
    zones = []
    for i in range(1, 9):
        row = (i - 1) // 3
        col = (i - 1) % 3
        status = 'green' if i % 3 != 0 else ('red' if i == 6 else 'yellow')
        
        zones.append({
            'zone_id': f"A{i}",
            'name': f"Zone A{i}",
            'status': status,
            'current_crop': ['Tomato', 'Wheat', 'Corn', 'Rice', 'Potato', 'Soybeans', 'Cabbage', 'Onion'][i-1],
            'soil_type': ['loamy', 'clay', 'sandy', 'silty', 'loamy', 'clay', 'sandy', 'loamy'][i-1],
            'area_sqm': 5000 + (i * 500),
            'last_scan': datetime.now().isoformat() if i < 5 else None,
            'qr_code': f"FARM-A{i}-{uuid.uuid4().hex[:6].upper()}"
        })
    return zones

def generate_demo_zone(zone_id):
    """Generate demo zone data"""
    crop = 'Tomato'
    soil = 'loamy'
    
    return {
        'zone_id': zone_id,
        'name': f"Zone {zone_id}",
        'status': 'green',
        'current_crop': crop,
        'soil_type': soil,
        'soil_info': SOIL_DATABASE.get(soil, {}),
        'rotation_info': CROP_ROTATION.get(crop.lower(), {}),
        'area_sqm': 5500,
        'last_scan': datetime.now().isoformat(),
        'disease_history': [],
        'qr_code': f"FARM-{zone_id}-{uuid.uuid4().hex[:6].upper()}"
    }

# ============================================================
# STATIC FILES
# ============================================================

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
