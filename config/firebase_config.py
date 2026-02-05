"""
Firebase Configuration for AgriScan
Setup instructions included at the bottom of this file
"""

import firebase_admin
from firebase_admin import credentials, firestore, storage
import os
import json

# Firebase initialization flag
_firebase_initialized = False
db = None
bucket = None


def initialize_firebase():
    """Initialize Firebase Admin SDK"""
    global _firebase_initialized, db, bucket
    
    if _firebase_initialized:
        return True
    
    try:
        # Option 1: Use service account JSON file
        cred_path = os.environ.get('FIREBASE_CREDENTIALS_PATH', 'config/serviceAccountKey.json')
        
        if os.path.exists(cred_path):
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred, {
                'storageBucket': os.environ.get('FIREBASE_STORAGE_BUCKET', 'vrukshak-f751b.firebasestorage.app')
            })
        # Option 2: Use environment variable with JSON string
        elif os.environ.get('FIREBASE_CREDENTIALS'):
            cred_dict = json.loads(os.environ.get('FIREBASE_CREDENTIALS'))
            cred = credentials.Certificate(cred_dict)
            firebase_admin.initialize_app(cred, {
                'storageBucket': os.environ.get('FIREBASE_STORAGE_BUCKET', 'vrukshak-f751b.firebasestorage.app')
            })
        else:
            print("WARNING: Firebase credentials not found. Running in demo mode.")
            print("To enable Firebase, either:")
            print("  1. Place serviceAccountKey.json in config/ folder")
            print("  2. Set FIREBASE_CREDENTIALS environment variable")
            return False
        
        db = firestore.client()
        bucket = storage.bucket()
        _firebase_initialized = True
        print("Firebase initialized successfully")
        return True
        
    except Exception as e:
        print(f"Firebase initialization error: {e}")
        print("Running in demo mode without Firebase")
        return False


def get_db():
    """Get Firestore database client"""
    if not _firebase_initialized:
        initialize_firebase()
    return db


def get_storage():
    """Get Firebase Storage bucket"""
    if not _firebase_initialized:
        initialize_firebase()
    return bucket


# ============================================
# DATABASE HELPER FUNCTIONS
# ============================================

def save_farm(farm_data):
    """Save farm data to Firestore"""
    try:
        if db:
            doc_ref = db.collection('farms').document(farm_data.get('id'))
            doc_ref.set(farm_data)
            return {'success': True, 'id': farm_data.get('id')}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def get_farm(farm_id):
    """Get farm data from Firestore"""
    try:
        if db:
            doc = db.collection('farms').document(farm_id).get()
            if doc.exists:
                return {'success': True, 'data': doc.to_dict()}
            return {'success': False, 'error': 'Farm not found'}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def get_all_farms(user_id=None):
    """Get all farms, optionally filtered by user"""
    try:
        if db:
            query = db.collection('farms')
            if user_id:
                query = query.where('user_id', '==', user_id)
            docs = query.stream()
            farms = [{'id': doc.id, **doc.to_dict()} for doc in docs]
            return {'success': True, 'data': farms}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def save_zone(zone_data):
    """Save zone data to Firestore"""
    try:
        if db:
            doc_ref = db.collection('zones').document(zone_data.get('id'))
            doc_ref.set(zone_data)
            return {'success': True, 'id': zone_data.get('id')}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def get_zone(zone_id):
    """Get zone data from Firestore"""
    try:
        if db:
            doc = db.collection('zones').document(zone_id).get()
            if doc.exists:
                return {'success': True, 'data': doc.to_dict()}
            return {'success': False, 'error': 'Zone not found'}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def get_zones_by_farm(farm_id):
    """Get all zones for a farm"""
    try:
        if db:
            docs = db.collection('zones').where('farm_id', '==', farm_id).stream()
            zones = [{'id': doc.id, **doc.to_dict()} for doc in docs]
            return {'success': True, 'data': zones}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def save_scan_result(scan_data):
    """Save disease scan result to Firestore"""
    try:
        if db:
            doc_ref = db.collection('scans').document()
            scan_data['id'] = doc_ref.id
            doc_ref.set(scan_data)
            return {'success': True, 'id': doc_ref.id}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def get_scans_by_zone(zone_id, limit=50):
    """Get scan history for a zone"""
    try:
        if db:
            docs = db.collection('scans')\
                .where('zone_id', '==', zone_id)\
                .order_by('timestamp', direction=firestore.Query.DESCENDING)\
                .limit(limit)\
                .stream()
            scans = [{'id': doc.id, **doc.to_dict()} for doc in docs]
            return {'success': True, 'data': scans}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def update_zone_status(zone_id, status, disease_info=None):
    """Update zone health status"""
    try:
        if db:
            update_data = {
                'status': status,
                'last_updated': firestore.SERVER_TIMESTAMP
            }
            if disease_info:
                update_data['current_disease'] = disease_info
            
            db.collection('zones').document(zone_id).update(update_data)
            return {'success': True}
        else:
            return {'success': False, 'error': 'Database not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


def upload_image(image_data, filename):
    """Upload image to Firebase Storage"""
    try:
        if bucket:
            blob = bucket.blob(f'scans/{filename}')
            blob.upload_from_string(image_data, content_type='image/jpeg')
            blob.make_public()
            return {'success': True, 'url': blob.public_url}
        else:
            return {'success': False, 'error': 'Storage not initialized'}
    except Exception as e:
        return {'success': False, 'error': str(e)}


# ============================================
# DEMO MODE DATA STORAGE (No Firebase)
# ============================================

class DemoStorage:
    """In-memory storage for demo mode when Firebase is not configured"""
    
    def __init__(self):
        self.farms = {}
        self.zones = {}
        self.scans = []
        self._scan_counter = 0
    
    def save_farm(self, farm_data):
        farm_id = farm_data.get('id')
        self.farms[farm_id] = farm_data
        return {'success': True, 'id': farm_id}
    
    def get_farm(self, farm_id):
        if farm_id in self.farms:
            return {'success': True, 'data': self.farms[farm_id]}
        return {'success': False, 'error': 'Farm not found'}
    
    def get_all_farms(self, user_id=None):
        farms = list(self.farms.values())
        if user_id:
            farms = [f for f in farms if f.get('user_id') == user_id]
        return {'success': True, 'data': farms}
    
    def save_zone(self, zone_data):
        zone_id = zone_data.get('id')
        self.zones[zone_id] = zone_data
        return {'success': True, 'id': zone_id}
    
    def get_zone(self, zone_id):
        if zone_id in self.zones:
            return {'success': True, 'data': self.zones[zone_id]}
        return {'success': False, 'error': 'Zone not found'}
    
    def get_zones_by_farm(self, farm_id):
        zones = [z for z in self.zones.values() if z.get('farm_id') == farm_id]
        return {'success': True, 'data': zones}
    
    def save_scan_result(self, scan_data):
        self._scan_counter += 1
        scan_data['id'] = f'scan_{self._scan_counter}'
        self.scans.append(scan_data)
        return {'success': True, 'id': scan_data['id']}
    
    def get_scans_by_zone(self, zone_id, limit=50):
        scans = [s for s in self.scans if s.get('zone_id') == zone_id]
        scans.sort(key=lambda x: x.get('timestamp', 0), reverse=True)
        return {'success': True, 'data': scans[:limit]}
    
    def update_zone_status(self, zone_id, status, disease_info=None):
        if zone_id in self.zones:
            self.zones[zone_id]['status'] = status
            if disease_info:
                self.zones[zone_id]['current_disease'] = disease_info
            return {'success': True}
        return {'success': False, 'error': 'Zone not found'}


# Create demo storage instance
demo_storage = DemoStorage()


def get_storage_handler():
    """Get appropriate storage handler (Firebase or Demo)"""
    if _firebase_initialized and db:
        return {
            'save_farm': save_farm,
            'get_farm': get_farm,
            'get_all_farms': get_all_farms,
            'save_zone': save_zone,
            'get_zone': get_zone,
            'get_zones_by_farm': get_zones_by_farm,
            'save_scan_result': save_scan_result,
            'get_scans_by_zone': get_scans_by_zone,
            'update_zone_status': update_zone_status,
            'mode': 'firebase'
        }
    else:
        return {
            'save_farm': demo_storage.save_farm,
            'get_farm': demo_storage.get_farm,
            'get_all_farms': demo_storage.get_all_farms,
            'save_zone': demo_storage.save_zone,
            'get_zone': demo_storage.get_zone,
            'get_zones_by_farm': demo_storage.get_zones_by_farm,
            'save_scan_result': demo_storage.save_scan_result,
            'get_scans_by_zone': demo_storage.get_scans_by_zone,
            'update_zone_status': demo_storage.update_zone_status,
            'mode': 'demo'
        }


"""
============================================
FIREBASE SETUP INSTRUCTIONS
============================================

1. CREATE FIREBASE PROJECT:
   - Go to https://console.firebase.google.com/
   - Click "Add project"
   - Name it (e.g., "agriscan-farm")
   - Disable Google Analytics (optional for hackathon)
   - Click "Create project"

2. ENABLE FIRESTORE:
   - In Firebase console, click "Build" > "Firestore Database"
   - Click "Create database"
   - Select "Start in test mode" (for hackathon)
   - Choose your region
   - Click "Enable"

3. ENABLE STORAGE:
   - Click "Build" > "Storage"
   - Click "Get started"
   - Select "Start in test mode"
   - Choose region and click "Done"

4. GET SERVICE ACCOUNT KEY:
   - Click the gear icon > "Project settings"
   - Go to "Service accounts" tab
   - Click "Generate new private key"
   - Download the JSON file
   - Rename it to "serviceAccountKey.json"
   - Place it in the "config/" folder of this project

5. SET ENVIRONMENT VARIABLES:
   Create a .env file in the project root:
   
   FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
   FIREBASE_CREDENTIALS_PATH=config/serviceAccountKey.json

6. FIRESTORE SECURITY RULES (for production):
   
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /farms/{farmId} {
         allow read, write: if request.auth != null;
       }
       match /zones/{zoneId} {
         allow read, write: if request.auth != null;
       }
       match /scans/{scanId} {
         allow read, write: if request.auth != null;
       }
     }
   }

7. STORAGE SECURITY RULES (for production):
   
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /scans/{allPaths=**} {
         allow read, write: if request.auth != null;
       }
     }
   }

============================================
"""
