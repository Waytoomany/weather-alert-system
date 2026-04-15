# ❄️ ColdChains Weather Alert System

A full-stack logistics monitoring system that tracks delivery routes and provides real-time weather risk alerts for cold-chain transportation.

---

## 🚀 Features
- 🌍 Interactive route maps (Leaflet)
- 🌦️ Real-time weather monitoring
- 🚨 Risk classification (Green / Yellow / Red)
- 📱 Mobile driver tracking (Expo app)
- 📄 PDF export for reports
- 🔐 User authentication (Driver / Coordinator)

---

## 🧱 Tech Stack

### Frontend
- React + Vite  
- Leaflet + React Leaflet (maps)  
- Axios (API calls)  
- jsPDF + AutoTable (PDF export)  

### Backend
- Spring Boot (Java)  
- Maven (wrapper included)  
- MySQL / AWS RDS  

### Mobile
- Expo (React Native)  

---

## ⚙️ Requirements

Install these before running:

- Node.js (v18+) → https://nodejs.org  
- Java JDK 17+ → https://adoptium.net  
- Git → https://git-scm.com  

Verify:
```
node -v
npm -v
java -version
git --version
```

---

## 📁 Project Structure

```
backend-spring/weather-alert   → Backend API  
frontend/vite-project          → React frontend  
mobile/coldchains-mobile       → Mobile app  
scripts/                       → Setup / run / kill scripts  
```

---

## ⚡ Quick Start (Recommended)

### Mac
```
./scripts/mac/setup.sh
./scripts/mac/dev-run.sh
```

### Windows
```
scripts\windows\setup.bat
scripts\windows\dev-run-all.bat
```

---

## 🔧 Manual Setup

### Frontend (IMPORTANT)

```
cd frontend/vite-project
npm install
npm install leaflet react-leaflet jspdf jspdf-autotable
npm run dev -- --host
```

Frontend runs at:  
http://localhost:5173

---

### Backend

Mac:
```
cd backend-spring/weather-alert
./mvnw spring-boot:run
```

Windows:
```
cd backend-spring\weather-alert
mvnw.cmd spring-boot:run
```

Backend runs at:  
http://localhost:8080

---

### Mobile

```
cd mobile/coldchains-mobile
npm install
npx expo start --lan --clear
```

---

## 🗺️ Map Setup (Leaflet)

Make sure Leaflet is installed:

```
npm install leaflet react-leaflet
```

### Required Import (VERY IMPORTANT)

Add this to your map component (ex: MapContainer.jsx or App.jsx):

```
import "leaflet/dist/leaflet.css";
```

### Container Styling

```
.map-container {
  height: 500px;
  width: 100%;
}
```

---

## 🧰 Scripts

### Mac
```
./scripts/mac/setup.sh
./scripts/mac/dev-run.sh
./scripts/mac/dev-kill.sh
```

### Windows
```
scripts\windows\setup.bat
scripts\windows\dev-run-all.bat
scripts\windows\dev-run-core.bat
scripts\windows\dev-kill.bat
```

---

## ⚠️ Common Issues

### Port already in use
Run kill script.

### Map not showing
- Make sure Leaflet CSS is imported  
- Make sure container has height  

### Frontend not connecting to backend
- Ensure backend is running  
- Check API base URL  

### Mobile not connecting
- Use same WiFi network  
- Run with --lan  

---

## 🔐 Environment Notes
- Do NOT commit passwords or API keys  
- Use environment variables  
- Configure database locally or via cloud  

---

## 🎯 Purpose

- Route monitoring  
- Weather risk detection  
- Alert tracking  
- PDF reporting  

---

## 👥 Team Notes
- Use setup scripts  
- Run commands in correct folders  
- Do not hardcode credentials  

---

## 📌 Demo Tips
- Run dev-run-all  
- Show map → alerts → route → PDF export  
