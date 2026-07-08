# IITH Laundry Hub Dashboard 🌀

A modern, streamlined frontend web application built with **React (Vite)**, **React Router v6**, and **Tailwind CSS**. This application optimizes the campus laundry workflow by directing authenticated users straight to an interactive washing machine management console.

---

## 🌍 The Real-World Problem & Solution

### The Problem
In campus residential hostels (like IIT Hyderabad), hundreds of students share a limited number of washing machines per floor. This results in severe operational inefficiencies:
* **The Waiting Game:** Students walk all the way to the laundry room only to find all machines occupied, leading to wasted time.
* **Ghost Bookings:** Traditional or informal slot booking systems suffer from "ghost bookings" where a user reserves a machine but doesn't show up, leaving the hardware idle.
* **Tracking Drift:** Simple countdown systems break down if a user closes their browser tab or device, making it impossible for other students to know exactly when a machine will actually become free.

### The Solution
This **Laundry Hub Dashboard** addresses these pain points by introducing a self-governing, transparent digital queue:
1. **Instant Room Overviews:** Students can check the live status of machines from their rooms before walking down.
2. **Auto-Expiring Reservation Windows:** Booked slots carry a strict 10-minute activation window. If a student fails to physically go and start the cycle, the slot automatically expires and opens back up for others.
3. **Persistent Crash-Proof Timers:** Run durations are tracked via absolute timestamps rather than local browser intervals. This ensures that even if a student shuts down their laptop, the live countdown remains perfectly synchronized for everyone else on the floor.

---

## 🚀 Key Architectural Upgrades

This project represents a complete migration from a single monolithic HTML file using structural DOM-manipulation states into a scalable, decoupled architecture:

* **Deterministic State Syncing:** Replaced scattered, error-prone global array appends with localized React state hooks (`useState`, `useEffect`) that automatically sync downstream state trees straight to browser `LocalStorage`.
* **Absolute Epoch Countdown Engines:** Migrated away from fragile string-parsing clocks (`"Hr:min"`) driven by interval DOM mutators. Active countdown timers now compute relative differences using absolute UNIX timestamps (`Date.now()`), rendering them immune to browser tab refreshes or client UI drift.
* **Declarative Route Interception:** Eliminated manual `.style.display = 'none'` toggles. The application utilizes React Router v6 conditional wrappers to enforce secure route guarding out of the box.

---

## 🧭 User Journey Navigation Flow
