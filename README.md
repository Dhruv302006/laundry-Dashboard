# IITH Laundry Hub Dashboard 🌀

A premium, modern full-stack web application optimizing campus laundry operations at IIT Hyderabad. Built with a **React (Vite)** + **Tailwind CSS** frontend, a modular **Node.js & Express** backend, a persistent **SQLite database**, and containerized using **Docker & Docker Compose**.

---

## 🌍 The Real-World Problem & Solution

### The Problem
In campus residential hostels (like IIT Hyderabad), hundreds of students share a limited number of washing machines. This leads to:
* **The Waiting Game:** Students walk to the laundry room only to find all machines occupied.
* **Ghost Bookings:** traditional sign-up lists suffer from "ghost bookings" where a user reserves a machine but doesn't show up, leaving the hardware idle.
* **Tracking Drift:** Simple client-side countdowns break down when a student closes their browser, making it impossible for others to know when a machine will free up.

### The Solution
The **IITH Laundry Hub** resolves these challenges by introducing a self-governing, transparent digital queue:
1. **Interactive Machine Bay Status**: Shows real-time occupancy and animated statuses of all 6 floor machines.
2. **Auto-Expiring Reservations**: Booked slots carry a strict 10-minute activation window. If the slot isn't started in time, it automatically cancels and opens up for others.
3. **Persistent Server-Side Timers**: Run countdowns are calculated using absolute database timestamps. If a student closes their laptop, the live countdown remains synchronized for everyone else.

---

## 🚀 Key Architectural Upgrades

* **Decoupled Full-Stack Architecture**: Migrated from a frontend-only `LocalStorage` app into a clean client-server REST API model.
* **Persistent Database Store (SQLite)**: Core slot bookings and sessions are stored in SQLite, configured with Docker volume-mapping for persistent container restarts.
* **JWT Token Authentication**: Google login tokens are verified server-side. Personalized Guest student sessions are generated using JWT keys.
* **State-of-the-Art UI/UX**:
  * Outfitted with Outfits/Inter modern typography and a high-fidelity glassmorphic dark theme.
  * Real-time washing machine graphics featuring physical vibration shakes (`animate-shake-slight`) and spinning drum rotations (`animate-spin-slow`) when active.
  * Custom corner-floating Toast Alert stack replacing ugly browser `alert(...)` blocks.
  * Interactive "Peak Hours" usage distribution bar charts.

---

## 📂 Project Directory Structure

```
iith-WM/
├── src/                      # React Frontend Client
│   ├── assets/               # SVGs, icons, and logos
│   ├── components/           # Protected Route guards
│   ├── context/              # Authentication JWT context provider
│   ├── pages/                # Login & LaundryDashboard views
│   ├── index.css             # Tailwind v4 imports, global custom scrollbars & keyframes
│   └── main.jsx              # React mounting root
├── server/                   # Node.js Express Backend
│   ├── helpers/              # JWT decoders, slot completion chronos
│   ├── middleware/           # auth validation middleware
│   ├── routes/               # Express modular routers (auth, slots, analytics)
│   ├── data/                 # SQLite database storage (Volume Mount Target)
│   ├── db.js                 # Database connection & schema tables initialiser
│   └── server.js             # Main server execution entry
├── Dockerfile                # Multi-stage container builder
├── docker-compose.yml        # Local port mapping & data volumes config
└── vite.config.js            # Vite configurations & dev-proxy server
```

---

## 🛠️ Getting Started

### Prerequisites
Make sure you have [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running on your system.

### Option A: Run via Docker (Recommended)
1. Launch **Docker Desktop**.
2. Run the build command in the project root:
   ```bash
   docker compose up --build
   ```
3. Open your browser and navigate to:
   👉 **[http://localhost:5000](http://localhost:5000)**

---

### Option B: Local Run (Without Docker)

#### 1. Setup local environment
```bash
# Install frontend dependencies
npm install

# Install server backend dependencies
npm run server:install
```

#### 2. Run in Development Mode
Start both client (port `5173`) and server (port `5000`) concurrently:
```bash
npm run dev
```
Navigate to the development proxy at: **[http://localhost:5173](http://localhost:5173)**.

#### 3. Run in Production Mode Locally
Build client bundles and start the backend Express server:
```bash
npm run build
npm start --prefix server
```
Navigate to: **[http://localhost:5000](http://localhost:5000)**.
