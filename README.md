# AgriScan - Smart Farm Management System

A comprehensive farm management solution that creates digital twins of agricultural fields, detects plant diseases using AI, and provides intelligent recommendations for treatment and crop rotation.

## Features

- **GPS-Based Field Scanning**: Use your phone as a drone substitute to map farm areas
- **Digital Twin Creation**: Create virtual representations of your farm with zone divisions
- **AI Disease Detection**: Upload or capture images to detect plant diseases with 95%+ accuracy
- **Zone Management**: Divide farms into zones (A1, A2, B1, etc.) with QR codes
- **Smart Recommendations**: Get fertilizer suggestions, organic treatments, and natural predators
- **Health Status Tracking**: Red zones (diseased) and green zones (healthy)
- **Crop Rotation Advisor**: Know what to plant next for optimal yield
- **Product Traceability**: QR codes link products back to their farm origin

## Project Structure

```
flask-farm-app/
├── app.py                    # Main Flask application
├── requirements.txt          # Python dependencies
├── config/
│   ├── firebase_config.py    # Firebase setup and helpers
│   └── serviceAccountKey.json # (You create this)
├── models/
│   └── disease_model.py      # Disease detection AI model
├── static/
│   ├── css/
│   │   └── style.css         # All styles
│   └── js/
│       ├── main.js           # Common utilities
│       ├── scan.js           # Disease scanning logic
│       ├── dashboard.js      # Dashboard functionality
│       └── zones.js          # Zone management
├── templates/
│   ├── index.html            # Landing page
│   ├── dashboard.html        # Main dashboard
│   ├── scan.html             # Disease scanning page
│   ├── zones.html            # Zone management
│   ├── zone_detail.html      # Individual zone view
│   └── product_info.html     # Product QR scanner
└── uploads/                  # Uploaded images (created automatically)
```

## Quick Start (5 Minutes)

### 1. Clone/Download the Project

```bash
# If you have git
git clone <your-repo-url>
cd flask-farm-app

# Or just create the folder and copy all files
mkdir flask-farm-app
cd flask-farm-app
# Copy all the files from v0
```

### 2. Set Up Python Environment

```bash
# Create virtual environment
python -m venv venv

# Activate it
# On Windows:
venv\Scripts\activate
# On Mac/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Run the Application (Demo Mode)

```bash
python app.py
```

The app will run at `http://localhost:5000` in demo mode (no Firebase required).

## Firebase Setup (For Persistent Data)

### Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"**
3. Enter project name: `agriscan-farm` (or your choice)
4. Disable Google Analytics (faster setup)
5. Click **"Create project"**

### Step 2: Enable Firestore Database

1. In Firebase console, click **"Build"** → **"Firestore Database"**
2. Click **"Create database"**
3. Select **"Start in test mode"** (for hackathon)
4. Choose your region (pick closest to you)
5. Click **"Enable"**

### Step 3: Enable Storage

1. Click **"Build"** → **"Storage"**
2. Click **"Get started"**
3. Select **"Start in test mode"**
4. Choose region and click **"Done"**

### Step 4: Get Service Account Key

1. Click the **gear icon** → **"Project settings"**
2. Go to **"Service accounts"** tab
3. Click **"Generate new private key"**
4. **Download** the JSON file
5. **Rename** it to `serviceAccountKey.json`
6. **Move** it to the `config/` folder

### Step 5: Create Environment File

Create a `.env` file in the project root:

```env
FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
FIREBASE_CREDENTIALS_PATH=config/serviceAccountKey.json
SECRET_KEY=your-secret-key-for-sessions
```

Replace `your-project-id` with your actual Firebase project ID.

### Step 6: Run with Firebase

```bash
python app.py
```

You should see: `Firebase initialized successfully`

## Using the Application

### 1. Create a Farm

1. Open `http://localhost:5000`
2. Click **"Get Started"** or go to Dashboard
3. Click **"New Farm"**
4. The app will request your GPS location
5. Walk around your farm boundaries
6. The app creates a digital map

### 2. Divide into Zones

1. Go to **"Zones"** in the dashboard
2. Click **"Create Zone"**
3. Mark the zone boundaries using GPS
4. Add zone information:
   - Zone ID (A1, A2, B1, etc.)
   - Current crop
   - Soil type
   - Planting date

### 3. Scan for Diseases

1. Go to **"Scan"** page
2. Either:
   - **Camera**: Point at plant leaves
   - **Upload**: Select image from gallery
3. Select the crop type
4. Click **"Analyze"**
5. View results:
   - Disease name and confidence
   - Severity level
   - Chemical treatments
   - Organic solutions
   - Natural predators
   - Prevention tips

### 4. View Zone QR Codes

1. Go to zone detail page
2. Click **"Generate QR Code"**
3. Print and place in field
4. Buyers can scan to see:
   - Farm origin
   - Soil information
   - Health history
   - Growing practices

### 5. Get Crop Rotation Advice

1. Go to zone detail
2. View **"Recommended Next Crops"**
3. See which crops to avoid
4. Understand benefits of each rotation

## Disease Detection Model

### Supported Crops & Diseases

| Crop | Diseases Detected |
|------|------------------|
| Tomato | Late Blight, Early Blight, Bacterial Spot, Leaf Mold, Septoria, Mosaic Virus, Yellow Leaf Curl, Spider Mites |
| Potato | Late Blight, Early Blight |
| Apple | Apple Scab, Black Rot, Cedar Rust |
| Corn | Common Rust, Northern Leaf Blight, Gray Leaf Spot |
| Grape | Black Rot, Esca, Leaf Blight |
| Rice | Leaf Blast, Brown Spot, Hispa |
| Wheat | Brown Rust, Yellow Rust |
| Pepper | Bacterial Spot |
| Cherry | Powdery Mildew |
| Strawberry | Leaf Scorch |

### Using the Full TensorFlow Model

For maximum accuracy (95%+), download the trained model:

1. Download from: [PlantVillage Model](https://www.kaggle.com/datasets/emmarex/plantdisease)
2. Or train your own using the PlantVillage dataset
3. Save as `models/plant_disease_model.h5`
4. Uncomment TensorFlow in requirements.txt:
   ```
   tensorflow==2.15.0
   ```
5. Update `disease_model.py`:
   ```python
   detector = DiseaseDetector(model_path='models/plant_disease_model.h5')
   ```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/farms` | GET | List all farms |
| `/api/farms` | POST | Create new farm |
| `/api/farms/<id>` | GET | Get farm details |
| `/api/zones` | GET | List zones for farm |
| `/api/zones` | POST | Create new zone |
| `/api/zones/<id>` | GET | Get zone details |
| `/api/zones/<id>/qr` | GET | Generate QR code |
| `/api/scan` | POST | Analyze plant image |
| `/api/rotation/<crop>` | GET | Get rotation advice |
| `/api/product/<code>` | GET | Get product info from QR |

## Hackathon Tips

### Demo Preparation

1. **Pre-create a farm** with zones before presenting
2. **Have sample diseased images** ready to upload
3. **Print QR codes** for physical demonstration
4. **Test GPS** at your presentation location

### Impressive Features to Highlight

1. **Real-time GPS tracking** during field scanning
2. **Instant AI analysis** with confidence scores
3. **Dual treatment options** (chemical + organic)
4. **Natural predator suggestions** for eco-friendly farming
5. **Complete traceability** from farm to consumer
6. **Crop rotation AI** for sustainable farming

### Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| GPS not working | Enable location permissions, use HTTPS |
| Camera not opening | Enable camera permissions in browser |
| Firebase errors | Check serviceAccountKey.json path |
| Images not uploading | Check uploads/ folder permissions |

## Technology Stack

- **Backend**: Flask 3.0 (Python)
- **Database**: Firebase Firestore
- **Storage**: Firebase Storage
- **AI/ML**: TensorFlow/Keras (or pattern matching for demo)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **APIs**: Geolocation API, MediaDevices API
- **QR**: qrcode library + jsQR for scanning

## Contributing

This is a hackathon project! Feel free to:
- Add more disease types
- Improve the AI model
- Add weather integration
- Build mobile app version
- Add IoT sensor support

## License

MIT License - Use freely for hackathons and learning!

---

Built with love for farmers everywhere!
