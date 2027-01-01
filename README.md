# 🚂 FreightBuddy — Real-Time Goods Train Intelligence System for Indian Railways

> **An Intelligent Operations Information & Real-Time GIS Telemetry Platform for Dedicated Freight Corridors (WDFC & EDFC).**

---

## 📌 Executive Overview

**FreightBuddy** is an end-to-end freight telemetry and machine-learning operations engine built for Indian Railways Dedicated Freight Corridors (Western DFC & Eastern DFC). It addresses critical operational bottlenecks in freight movement by offering real-time continuous GIS polyline tracking, automated halt logging, dual-role notifications (Control Room vs. Shippers), and ML-based dynamic ETA predictions.

---

## ✨ Key Features

- 🛰️ **Smooth Real-Time GIS Telemetry Tracking**:
  - Continuous mathematical polyline spatial interpolation along Indian Railways junction coordinates.
  - CSS gliding marker transitions running on a 2.5-second telemetry tick cadence.
  - Interactive Leaflet map rendering 7 authentic Indian Railways freight rakes across WDFC & EDFC.

- 📦 **7 Authentic Indian Railways Freight Dataset**:
  - `BOXNHL/31405`: NTPC Thermal Coal Heavy Haul (EDFC)
  - `BCNA/28109`: UltraTech Cement Rake (WDFC)
  - `BLCA/60012`: Double-Stack CONCOR Container Express (WDFC)
  - `BTPN/32104`: IOCL POL Petroleum Tanker Rake (WDFC)
  - `BCNHL/29014`: FCI Foodgrain Wheat Special Rake (WDFC)
  - `RORO/70018`: Mahindra Logistics Roll-On Roll-Off Truck Rake (WDFC)
  - `BOBYN/44102`: Tata Steel Iron Ore Hopper Rake (EDFC)

- 🔔 **Dual-Role Notification & Alert System**:
  - **Control Room Controllers (`control@freightbuddy.com`)**: Operational alerts focusing on dispatch, section congestion, signal/power trippings, and control actions.
  - **Freight Customers (`customer@freightbuddy.com`)**: Cargo-centric alerts focusing on rake location, commodity tracking, revised ETA, and delay impacts.

- 🧠 **Arrival prediction with machine learning**:
  - Likely time, an 8-in-10 arrival window, chance of being late and the reasons for every train. Warns about trains likely to arrive close together, and answers "what if" questions. Trained on computer-made trips: see "Arrival prediction" below before reading the scores.
- 🧪 **Automated Testing Suite**:
  - 8 Pytest tests covering notification filtering, halt injection, simulation ticks, and continuous spatial coordinate bounds.

---

## 🛠️ Technology Stack

| Component | Technology |
| :--- | :--- |
| **Backend Framework** | Python 3.13 / FastAPI / Uvicorn |
| **Database & ORM** | SQLite3 / SQLAlchemy |
| **Machine Learning** | Scikit-Learn / NumPy / Pandas |
| **Frontend Framework** | React 18 / TypeScript / Vite |
| **GIS & Mapping** | Leaflet / React-Leaflet |
| **Testing Suite** | Pytest / FastAPI TestClient |

---

## 🧪 Arrival prediction (read this)

For every train the site shows a likely arrival time, a window it should fall in about 8 times in 10, the chance of being more than 15 minutes late, and the reasons in minutes. It also warns when two trains are likely to reach the same place within 3 hours.

**All training trips are computer-made, so these results say nothing yet about real trains.** They come from `backend/app/ml/model_card.json`, on the newest trips, which the model had not seen:

| | Average miss |
| :--- | ---: |
| Arrival model | 54.6 min |
| Best simple guess (a straight-line formula) | 60.8 min |
| Assuming no more delay | 62.6 min |

- The window held 80.0% of the arrivals and was 164 minutes wide on average. For trips over 1,000 km it held 75.4%.
- On a made-up railway with more and longer stops than the one it learned from, the window held only 60.6%. A model trained on made-up trips can be this wrong on a real line.
- A random forest on the same trips missed by 57.4 minutes on average, but was slightly better at avoiding very big misses. The "How it learns" tab shows both, with the mean, median, mode and variance.
- An earlier model reported R-squared 0.998. Its target was calculated from its own inputs, and it gave stopped trains delays of many hours. It has been replaced.

How it works, its assumptions, and how to train it on recorded trips: [docs/arrival-model.md](docs/arrival-model.md).

## 📦 Deployment

The repository includes a Vercel configuration (`vercel.json`, `api/index.py`). Set these environment variables in the Vercel project before you deploy:

| Variable | What it is |
| :--- | :--- |
| `JWT_SECRET` | Long random text that signs logins |
| `CUSTOMER_PASSWORD` | Password for the two customer test accounts |
| `STAFF_PASSWORD` | Password for the control room and admin test accounts |

Without them the site still starts, but nobody can log in to the test accounts. The online database is temporary, so halts and alerts go back to the sample data from time to time.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Python 3.10+
- Node.js 18+ and `npm`

### 2. Backend Setup
```bash
# Navigate to backend directory
cd backend

# Install Python dependencies
pip install -r requirements.txt

# Create a private login key in backend/.env (not uploaded to GitHub). On Vercel, add JWT_SECRET in the project settings instead
python -c "import secrets; open('.env', 'a').write('JWT_SECRET=' + secrets.token_hex(32) + '\n')"

# Seed authentic 7-train dataset & users
python seed.py

# Run FastAPI backend server
python -m uvicorn main:app --reload --port 8000
```

### 3. Frontend Setup
```bash
# Open a new terminal and navigate to frontend directory
cd frontend

# Install Node dependencies
npm install

# Run Vite development server
npm run dev
```

### 4. Running Automated Tests
```bash
cd backend
python -m pytest tests/
```

---

## 👤 Pre-configured Test Accounts

| Role | Email | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Control Room Controller** | `control@freightbuddy.com` | `password123` (local only) | Operational Control & Full Fleet GIS Telemetry |
| **Freight Customer (Shipper)** | `customer@freightbuddy.com` | `password123` (local only) | Customer-Specific Consignments & ETA Alerts |
| **CONCOR Freight Dispatch** | `concor@freightbuddy.com` | `password123` (local only) | EXIM Container Fleet Tracking |
| **FOIS Administrator** | `admin@freightbuddy.com` | `password123` (local only) | System Administration & Config |

---

## 📄 License & Academic Attribution
Developed as part of the Information Technology Academic Project (Semester V). All rights reserved.
