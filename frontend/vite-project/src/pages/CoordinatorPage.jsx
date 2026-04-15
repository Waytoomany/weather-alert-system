import TopBar from "../components/TopBar";
import {useState, useEffect, useRef, useCallback, useMemo} from "react";
import {useNavigate} from "react-router-dom";
import "leaflet/dist/leaflet.css";
import {apiFetch} from "../lib/api";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import MapContainer from "../components/MapContainer";
import RouteCard from "../components/RouteCard";
import "./DriverPage.css"; // Reuse driver page layout styles

import activeDriverIcon from "../assets/icons/activeDriver.png";
import criticalAlertIcon from "../assets/icons/criticalAlert.png";
import onScheduleIcon from "../assets/icons/onSchedule.png";
import thermometerIcon from "../assets/icons/thermometerIcon.png";

function NavigationBar({ usedTab, setUsedTab }) {
      const tabs = ["Overview", "Route Management", "Audit Trail", "User Management", "Account Settings"];

      return (
        <div
          style={{
            display: "inline-flex",
            gap: 0,
            padding: 4,
            background: "#f1f3f5",
            borderRadius: 25,
            marginBottom: 20
          }}
        >
          {tabs.map((tab) => {
            const isActive = usedTab === tab;

            return (
              <button
                key={tab}
                onClick={() => setUsedTab(tab)}
                style={{
                  border: "none",
                  borderRadius: 20,
                  background: isActive ? "white" : "transparent",
                  padding: "10px 20px",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  color: isActive ? "#228be6" : "#495057",
                  boxShadow: isActive ? "0 2px 4px rgba(0,0,0,0.1)" : "none",
                  transition: "all 0.2s"
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>
      );
    }

function InformationCards({ stats }) {
    const activeDrivers = stats?.["activeDrivers"] ?? 0;
    const criticalAlerts = stats?.["criticalAlerts"] ?? 0;
    const avgExternalTemp = stats?.["avgExternalTemp"] ?? "0°F";
    const onSchedule = stats?.["onSchedule"] ?? "0/0";

    const info = [
        { title: "Active Drivers", value: activeDrivers, icon: activeDriverIcon, color: "#3b82f6" },
        { title: "Critical Alerts", value: criticalAlerts, icon: criticalAlertIcon, color: "#ef4444" },
        { title: "Avg External Temp", value: avgExternalTemp, icon: thermometerIcon, color: "#f59e0b" },
        { title: "On Schedule", value: onSchedule, icon: onScheduleIcon, color: "#10b981" }
    ];

    return(
        <div
            style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 20,
                marginBottom: 25
                }}

        >
            {info.map((information, index) => (
                <InformationBox
                    key={index}
                    title={information.title}
                    value={information.value}
                    icon={information.icon}
                    color={information.color}
                />
                ))}

        </div>
        );
    }

function InformationBox({title, value, icon, color})
{
    return (
     <div
       style={{
         background: "white",
         padding: "20px 24px",
         borderRadius: 16,
         boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
         border: "1px solid #f1f3f5",
         display: "flex",
         justifyContent: "space-between",
         alignItems: "center"
       }}
     >
       <div>
         <div style={{ fontSize: 14, color: "#64748b", fontWeight: 500, marginBottom: 4 }}>
           {title}
         </div>
         <div style={{ fontSize: 28, fontWeight: 700, color: "#1e293b" }}>
           {value}
         </div>
       </div>
       <div style={{ display: "flex", alignItems: "center" }}>
         <img
           src={icon}
           alt="icon"
           style={{ width: 28, height: 28, objectFit: "contain" }}
         />
       </div>
     </div>
   );
 }


const formatDriverLocation = (driver) => {
    const name = String(driver?.locationName || "").trim();
    const hasCoords = Number.isFinite(driver?.lat) && Number.isFinite(driver?.lng);
    if (name) return name;
    if (hasCoords) return "On route";
    return "Unknown location";
};

const formatUpdatedTime = (timestamp) => {
    if (!timestamp) return "Unknown";
    try {
        return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
        return "Unknown";
    }
};

function DriverStatus({ drivers, onSelectDriver, selectedDriver, weatherData, currentLocation }) {
    return (
        <div
            style={{
                background: "white",
                padding: "24px",
                borderRadius: 16,
                boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
                border: "1px solid #f1f3f5",
                height: "100%",
                boxSizing: "border-box",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column"
            }}
        >
            <h3 style={{ margin: "0 0 20px 0", fontSize: "1.1rem", fontWeight: "700", color: "#1e293b" }}>Driver Status</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {drivers && drivers.map((d, index) => {
                    const fullName = d.fullName || d.username;
                    const driverId = d.driverId || `D00${index + 1}`;
                    const risk = d.risk?.toLowerCase() || "low";
                    const isSelected = selectedDriver?.username === d.username;
                    const riskColor = risk === "extreme" ? "#ef4444" : risk === "high" ? "#f59e0b" : "#10b981";

                    if (isSelected) {
                        return (
                            <div
                                key={index}
                                style={{
                                    background: "#f8fbff",
                                    padding: "20px",
                                    borderRadius: 16,
                                    border: "2px solid #3b82f6",
                                    cursor: "default",
                                    transition: "all 0.2s ease",
                                    boxShadow: "0 4px 12px rgba(59, 130, 246, 0.15)"
                                }}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                                    <div>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                            <span style={{ fontSize: "20px" }}>📡</span>
                                            <h4 style={{ margin: 0, fontSize: "1.1rem", color: "#1e293b", fontWeight: "700" }}>Weather Monitor</h4>
                                        </div>
                                        <span style={{ fontSize: "13px", color: "#64748b", marginLeft: "28px" }}>{fullName}</span>
                                    </div>
                                    <span style={{
                                        fontSize: "12px",
                                        padding: "4px 12px",
                                        borderRadius: "20px",
                                        background: `${riskColor}15`,
                                        color: riskColor,
                                        fontWeight: "800",
                                        textTransform: "uppercase"
                                    }}>
                                        {risk}
                                    </span>
                                </div>

                                <div style={{
                                    display: "grid",
                                    gridTemplateColumns: "1fr 1fr",
                                    gap: "12px",
                                    marginBottom: "16px",
                                    background: "#f1f5f9",
                                    padding: "12px",
                                    borderRadius: "12px"
                                }}>
                                    <div style={{ textAlign: "center" }}>
                                        <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>Temp</div>
                                        <div style={{ fontSize: "18px", fontWeight: "700", color: "#1e293b" }}>{weatherData?.temperature || d.tempF}°F</div>
                                    </div>
                                    <div style={{ textAlign: "center", borderLeft: "1px solid #e2e8f0" }}>
                                        <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>Wind</div>
                                        <div style={{ fontSize: "18px", fontWeight: "700", color: "#1e293b" }}>{weatherData?.windSpeed || 0} mph</div>
                                    </div>
                                    <div style={{ textAlign: "center", borderTop: "1px solid #e2e8f0", paddingTop: "8px" }}>
                                        <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>UV Index</div>
                                        <div style={{ fontSize: "14px", fontWeight: "700", color: "#1e293b" }}>{weatherData?.uvIndex || "Low"}</div>
                                    </div>
                                    <div style={{ textAlign: "center", borderLeft: "1px solid #e2e8f0", borderTop: "1px solid #e2e8f0", paddingTop: "8px" }}>
                                        <div style={{ fontSize: "11px", color: "#64748b", textTransform: "uppercase", fontWeight: "600" }}>Condition</div>
                                        <div style={{ fontSize: "12px", fontWeight: "700", color: "#1e293b" }}>{weatherData?.conditions || "Unknown"}</div>
                                    </div>
                                </div>

                                <div style={{ fontSize: "13px", color: "#475569", marginBottom: "12px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                        <span>📍</span> {selectedDriver?.username === d.username && currentLocation ? currentLocation : formatDriverLocation(d)}
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#94a3b8", fontSize: "11px" }}>
                                        <span>⏱️</span> Updated: {formatUpdatedTime(d.recordedAt || d.updatedAt || d.updated_at)}
                                    </div>
                                </div>

                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b", marginBottom: "6px", fontWeight: "500" }}>
                                    <span>Route Progress</span>
                                    <span>{Math.round((d.progress || 0) * 100)}%</span>
                                </div>
                                <div style={{ width: "100%", height: "8px", background: "#e2e8f0", borderRadius: "4px", overflow: "hidden" }}>
                                    <div style={{
                                        width: `${(d.progress || 0) * 100}%`,
                                        height: "100%",
                                        background: "#3b82f6",
                                        borderRadius: "4px"
                                    }}></div>
                                </div>

                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onSelectDriver(null);
                                    }}
                                    style={{
                                        width: "100%",
                                        marginTop: "16px",
                                        padding: "8px",
                                        background: "white",
                                        border: "1px solid #e2e8f0",
                                        borderRadius: "8px",
                                        fontSize: "12px",
                                        fontWeight: "600",
                                        color: "#64748b",
                                        cursor: "pointer"
                                    }}
                                >
                                    Close Monitor
                                </button>
                            </div>
                        );
                    }

                    return (
                        <div
                            key={index}
                            onClick={() => onSelectDriver && onSelectDriver(d)}
                            style={{
                                background: "white",
                                padding: "16px",
                                borderRadius: 12,
                                border: "1px solid #f1f3f5",
                                cursor: "pointer",
                                transition: "all 0.2s ease",
                                boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                                <div>
                                    <h4 style={{ margin: 0, fontSize: "1rem", color: "#1e293b", fontWeight: "600" }}>{fullName}</h4>
                                    <span style={{ fontSize: "12px", color: "#64748b" }}>{driverId}</span>
                                </div>
                                <span style={{
                                    fontSize: "11px",
                                    padding: "4px 10px",
                                    borderRadius: "12px",
                                    background: `${riskColor}15`,
                                    color: riskColor,
                                    fontWeight: "bold",
                                    textTransform: "capitalize"
                                }}>
                                    {risk}
                                </span>
                            </div>

                            <div style={{ fontSize: "13px", color: "#475569", marginBottom: "12px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                    <span>📍</span> {selectedDriver?.username === d.username && currentLocation ? currentLocation.replace("In route to ", "") : formatDriverLocation(d)}
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#94a3b8", fontSize: "11px" }}>
                                    <span>⏱️</span> Updated: {formatUpdatedTime(d.recordedAt || d.updatedAt || d.updated_at)}
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                    <span>🌡️</span> External Temp: <strong>{d.tempF}°F</strong>
                                </div>
                            </div>

                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b", marginBottom: "6px", fontWeight: "500" }}>
                                <span>Progress</span>
                                <span>{Math.round((d.progress || 0) * 100)}%</span>
                            </div>
                            <div style={{ width: "100%", height: "8px", background: "#f1f5f9", borderRadius: "4px", overflow: "hidden" }}>
                                <div style={{
                                    width: `${(d.progress || 0) * 100}%`,
                                    height: "100%",
                                    background: "#3b82f6",
                                    borderRadius: "4px"
                                }}></div>
                            </div>
                        </div>
                    );
                })}
                {(!drivers || drivers.length === 0) && <p style={{ color: "#94a3b8", textAlign: "center", padding: "20px" }}>No active drivers.</p>}
            </div>
        </div>
    );
}

function AlertFeed({ onSelectDriver }) {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchAlerts = useCallback(async () => {
        try {
            const res = await apiFetch("/alerts");
            if (res.ok) {
                const data = await res.json();
                setAlerts(data);
            }
        } catch (err) {
            console.error("Failed to fetch alerts:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAlerts();
        const interval = setInterval(fetchAlerts, 30000); // Poll every 30s
        return () => clearInterval(interval);
    }, [fetchAlerts]);

    const handleAcknowledge = async (e, alertId) => {
        e.stopPropagation();
        try {
            const res = await apiFetch(`/alerts/${alertId}/acknowledge`, { method: "POST" });
            if (res.ok) {
                fetchAlerts();
            }
        } catch (err) {
            console.error("Failed to acknowledge alert:", err);
        }
    };

    return (
        <div
            style={{
                background: "white",
                padding: "24px",
                borderRadius: 16,
                boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
                border: "1px solid #f1f3f5",
                marginTop: "20px"
            }}
        >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
                <span style={{ fontSize: "20px" }}>⚠️</span>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "700", color: "#1e293b" }}>Alert Feed</h3>
            </div>
            <div
                className="alerts-scroll-container"
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    maxHeight: "400px",
                    overflowY: "auto",
                    paddingRight: "4px"
                }}
            >
                {loading && alerts.length === 0 && <p style={{ textAlign: "center", color: "#94a3b8" }}>Loading alerts...</p>}
                {!loading && alerts.length === 0 && (
                    <div style={{ textAlign: "center", padding: "30px", background: "#f8fafc", borderRadius: 12, color: "#64748b" }}>
                        All systems normal. No active alerts.
                    </div>
                )}
                {alerts.map((a, index) => {
                    const isCritical = a.type === "critical";
                    const isAcknowledged = a.acknowledged;
                    const timeStr = new Date(a.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });

                    return (
                        <div
                            key={a.id || index}
                            onClick={() => onSelectDriver && onSelectDriver({ username: a.username })}
                            style={{
                                background: isAcknowledged ? "#f8fafc" : (isCritical ? "#fff1f2" : "#fffbeb"),
                                padding: "16px 20px",
                                borderRadius: 12,
                                borderLeft: `5px solid ${isAcknowledged ? "#cbd5e1" : (isCritical ? "#ef4444" : "#f59e0b")}`,
                                cursor: "pointer",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                transition: "all 0.2s",
                                boxShadow: "0 1px 2px rgba(0,0,0,0.02)",
                                opacity: isAcknowledged ? 0.7 : 1
                            }}
                        >
                            <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                    <span style={{ fontWeight: "bold", fontSize: "15px", color: isAcknowledged ? "#475569" : (isCritical ? "#991b1b" : "#92400e") }}>
                                        {a.username}
                                    </span>
                                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                                        - {a.title}
                                    </span>
                                </div>
                                <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "8px", display: "flex", alignItems: "center", gap: "4px" }}>
                                    🕒 {timeStr} {isAcknowledged && `• Acknowledged at ${new Date(a.acknowledgedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                                </div>
                            </div>
                            {!isAcknowledged && (
                                <button
                                    onClick={(e) => handleAcknowledge(e, a.id)}
                                    style={{
                                        padding: "6px 14px",
                                        borderRadius: "8px",
                                        border: "1px solid",
                                        borderColor: isCritical ? "#fca5a5" : "#fcd34d",
                                        background: "white",
                                        color: isCritical ? "#ef4444" : "#f59e0b",
                                        fontSize: "12px",
                                        fontWeight: "600",
                                        cursor: "pointer"
                                    }}
                                >
                                    Acknowledge
                                </button>
                            )}
                            {isAcknowledged && (
                                <span style={{ fontSize: "12px", color: "#10b981", fontWeight: "600" }}>✓ Acknowledged</span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function RouteManagement({ drivers, onRefresh }) {
    const [importing, setImporting] = useState(false);
    const [selectedDriverForImport, setSelectedDriverForImport] = useState("");
    const [routeStops, setRouteStops] = useState([]);
    const [geometryPoints, setGeometryPoints] = useState([]);
    const [routeName, setRouteName] = useState("");
    const [routes, setRoutes] = useState([]);
    const [loadingRoutes, setLoadingRoutes] = useState(false);
    const [editingRouteId, setEditingRouteId] = useState(null);
    const [isPrimary, setIsPrimary] = useState(false);
    const [isMapEditing, setIsMapEditing] = useState(true);
    const fileInputRef = useRef(null);
    const dragStopIndexRef = useRef(null);
    const [saveProgress, setSaveProgress] = useState(0);
    const [saveStatus, setSaveStatus] = useState("");

    const fetchRoutes = useCallback(async () => {
        setLoadingRoutes(true);
        try {
            const res = await apiFetch("/coordinator/routes");
            if (res.ok) {
                const data = await res.json();
                setRoutes(Array.isArray(data) ? data : []);
            } else {
                setRoutes([]);
            }
        } catch (err) {
            console.error("Failed to fetch routes:", err);
            setRoutes([]);
        } finally {
            setLoadingRoutes(false);
        }
    }, []);

    useEffect(() => {
        void fetchRoutes();
    }, [fetchRoutes]);

    const normalizeCoordinates = (points) => {
        if (!Array.isArray(points)) return [];

        return points
            .map((point, index) => ({
                lat: Number(point?.lat),
                lng: Number(point?.lng),
                name: String(point?.name || `Stop ${index + 1}`)
            }))
            .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));
    };

    const simplifyGeometryPoints = (points, maxPoints = 2500) => {
        if (!Array.isArray(points)) return [];
        if (points.length <= maxPoints) return points;

        const step = Math.ceil(points.length / maxPoints);
        const simplified = points.filter((_, index) => (
            index === 0 || index === points.length - 1 || index % step === 0
        ));

        const lastPoint = points[points.length - 1];
        const alreadyHasLastPoint = simplified.some((point) => (
            point.lat === lastPoint.lat && point.lng === lastPoint.lng
        ));

        if (!alreadyHasLastPoint) {
            simplified.push(lastPoint);
        }

        console.log(`Route simplified: ${points.length} -> ${simplified.length} points`);
        return simplified;
    };

    const resetEditor = () => {
        setRouteStops([]);
        setGeometryPoints([]);
        setRouteName("");
        setEditingRouteId(null);
        setSelectedDriverForImport("");
        setIsPrimary(false);
    };

    const handleDeleteRoute = async (routeId) => {
        if (!window.confirm("Are you sure you want to delete this route?")) return;

        try {
            const res = await apiFetch(`/coordinator/routes/${routeId}`, {
                method: "DELETE"
            });

            if (res.ok) {
                void fetchRoutes();
                if (onRefresh) void onRefresh();
            } else {
                const errorText = await res.text();
                alert(errorText || "Failed to delete route");
            }
        } catch (err) {
            console.error("Error deleting route:", err);
            alert("Error deleting route");
        }
    };

    const handleEditRoute = async (route) => {
        try {
            const routeId = route.routeId ?? route.id;
            const res = await apiFetch(`/coordinator/routes/${routeId}`);

            if (!res.ok) {
                alert("Failed to load route for editing");
                return;
            }

            const data = await res.json();

            setEditingRouteId(data.routeId);
            setRouteName(data.title || "");

            const stops = Array.isArray(data.stops)
                ? data.stops.map((s) => ({
                    lat: Number(s.lat),
                    lng: Number(s.lng),
                    name: s.name || ""
                }))
                : [];

            const geometry = Array.isArray(data.geometryPoints) && data.geometryPoints.length > 0
                ? data.geometryPoints.map((p) => ({
                    lat: Number(p.lat),
                    lng: Number(p.lng),
                    name: p.name || "Path Point"
                }))
                : stops;

            setRouteStops(stops);
            setGeometryPoints(geometry);
            setSelectedDriverForImport(data.driverUsername || "");
            setIsPrimary(data.isPrimary || false);
        } catch (err) {
            console.error("Error loading route for edit:", err);
            alert("Error loading route for edit");
        }
    };

    const handleCreateRoute = () => {
        setEditingRouteId(null);
        setRouteName("New Route");
        const initialStops = [
            { name: "Origin", lat: 0, lng: 0 },
            { name: "Destination", lat: 0, lng: 0 }
        ];
        setRouteStops(initialStops);
        setGeometryPoints(initialStops);
    };

    const handleImportClick = () => {
        if (!selectedDriverForImport) {
            alert("Please select a driver first to assign the route.");
            return;
        }
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();

        reader.onload = async (event) => {
            try {
                const result = event.target?.result;
                const text = typeof result === "string" ? result : "";

                // Reset variables for each file upload
                let coordinates = [];
                let parsedStops = [];
                let parsedRouteName = `Imported ${file.name}`;

                try {
                    const json = JSON.parse(text);

                    if (json.type === "FeatureCollection" || json.type === "Feature") {
                        const feature =
                            json.type === "Feature"
                                ? json
                                : Array.isArray(json.features) && json.features.length > 0
                                    ? json.features[0]
                                    : null;

                        if (!feature || !feature.geometry) {
                            alert("Failed to load route: GeoJSON feature not found.");
                            return;
                        }

                        const origin = feature.properties?.origin || "Origin";
                        const destination = feature.properties?.destination || "Destination";

                        parsedRouteName = `${origin} to ${destination}`;

                        if (feature.geometry.type === "LineString") {
                            const coords = Array.isArray(feature.geometry.coordinates)
                                ? feature.geometry.coordinates
                                : [];

                            if (coords.length === 0) {
                                alert("Failed to load route: no coordinates found.");
                                return;
                            }

                            coordinates = coords.map((coord, index) => ({
                                lat: coord[1],
                                lng: coord[0],
                                name:
                                    index === 0
                                        ? origin
                                        : index === coords.length - 1
                                            ? destination
                                            : `Path Point ${index + 1}`
                            }));

                            parsedStops = [
                                {
                                    name: origin,
                                    lat: coords[0][1],
                                    lng: coords[0][0]
                                },
                                {
                                    name: destination,
                                    lat: coords[coords.length - 1][1],
                                    lng: coords[coords.length - 1][0]
                                }
                            ];
                        } else if (feature.geometry.type === "Point") {
                            const coord = feature.geometry.coordinates;
                            coordinates = [
                                {
                                    lat: coord[1],
                                    lng: coord[0],
                                    name: feature.properties?.name || "Waypoint"
                                }
                            ];
                            parsedStops = coordinates;
                        } else {
                            alert("Failed to load route: only LineString GeoJSON is supported.");
                            return;
                        }
                    } else if (Array.isArray(json)) {
                        coordinates = json;
                        parsedStops = json.length > 1
                            ? [json[0], json[json.length - 1]]
                            : json;
                    } else if (Array.isArray(json.coordinates)) {
                        coordinates = json.coordinates;
                        parsedStops = json.coordinates.length > 1
                            ? [json.coordinates[0], json.coordinates[json.coordinates.length - 1]]
                            : json.coordinates;
                    } else {
                        alert("Failed to load route: format not recognized.");
                        return;
                    }
                } catch (parseErr) {
                    alert("Failed to load route: " + parseErr.message);
                    return;
                }

                const normalizedCoordinates = simplifyGeometryPoints(normalizeCoordinates(coordinates));
                const normalizedStops = normalizeCoordinates(parsedStops);

                if (normalizedCoordinates.length === 0) {
                    alert("Failed to load route: no valid coordinates found.");
                    return;
                }

                setGeometryPoints(normalizedCoordinates);
                setRouteStops(normalizedStops.length > 0 ? normalizedStops : normalizedCoordinates);

                if (!editingRouteId) {
                    setRouteName(parsedRouteName || "Imported Route");
                }
            } catch (err) {
                console.error("Error loading route:", err);
                alert(`Failed to load route: ${err.message}`);
            } finally {
                e.target.value = ""; // Reset input
            }
        };
        reader.readAsText(file);
    };

    const handlePointChange = (index, field, value) => {
        const newStops = [...routeStops];
        newStops[index] = {
            ...newStops[index],
            [field]: field === "name" ? value : Number(value)
        };
        setRouteStops(newStops);
    };

    const handleRemovePoint = (index) => {
        setRouteStops(routeStops.filter((_, i) => i !== index));
    };

    const handleAddPoint = () => {
        setRouteStops([
            ...routeStops,
            {
                name: `Stop ${routeStops.length + 1}`,
                lat: 0,
                lng: 0
            }
        ]);
    };

    const handleStopDragStart = (index) => {
        dragStopIndexRef.current = index;
    };

    const handleStopDragOver = (event) => {
        event.preventDefault();
    };

    const handleStopDrop = (index) => {
        const fromIndex = dragStopIndexRef.current;
        dragStopIndexRef.current = null;

        if (fromIndex === null || fromIndex === index) return;

        const updatedStops = [...routeStops];
        const [moved] = updatedStops.splice(fromIndex, 1);
        updatedStops.splice(index, 0, moved);
        setRouteStops(updatedStops);
    };

    const previewMapPoints = routeStops;

    const handleSetPrimary = async (routeId) => {
        try {
            const res = await apiFetch(`/coordinator/routes/${routeId}/set-primary`, {
                method: "POST"
            });
            if (res.ok) {
                void fetchRoutes();
                if (onRefresh) void onRefresh();
            } else {
                alert("Failed to set primary route");
            }
        } catch (err) {
            console.error("Error setting primary route:", err);
        }
    };

    const handleAssignDriverToRoute = async (routeId, username) => {
        try {
            const res = await apiFetch(`/coordinator/routes/${routeId}/assign-driver`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, isPrimary: false })
            });

            if (res.ok) {
                await fetchRoutes();
                if (onRefresh) void onRefresh();
            } else {
                const text = await res.text();
                alert(`Failed to assign driver: ${text || res.status}`);
            }
        } catch (err) {
            console.error("Failed to assign driver:", err);
            alert(`Failed to assign driver: ${err.message}`);
        }
    };

    const submitRoute = async () => {
        if (!selectedDriverForImport || routeStops.length === 0) {
            alert("Please choose a driver and make sure the route has at least one stop.");
            return;
        }

        setImporting(true);
        setSaveProgress(5);
        setSaveStatus("Validating route…");

        const normalizedStops = normalizeCoordinates(routeStops);
        let normalizedGeometry = simplifyGeometryPoints(normalizeCoordinates(geometryPoints.length > 0 ? geometryPoints : routeStops));

        // Keep geometry endpoints aligned with stop endpoints to avoid offset first/last markers
        if (normalizedGeometry.length > 1 && normalizedStops.length > 0) {
            normalizedGeometry = [
                { lat: normalizedStops[0].lat, lng: normalizedStops[0].lng },
                ...normalizedGeometry.slice(1, normalizedGeometry.length - 1),
                {
                    lat: normalizedStops[normalizedStops.length - 1].lat,
                    lng: normalizedStops[normalizedStops.length - 1].lng
                }
            ];
        }

        // If we're editing on the map and geometry, align geometry to stops to avoid duplicate/straight fallback lines
        if (isMapEditing && normalizedGeometry.length <= normalizedStops.length) {
            normalizedGeometry = [...normalizedStops];
        }

        if (normalizedStops.length === 0) {
            alert("No valid route stops are available to save.");
            return;
        }

        const selectedDriver = drivers.find((d) => d.username === selectedDriverForImport);

        if (!selectedDriver) {
            alert("Selected driver was not found.");
            return;
        }

        setSaveProgress(25);
        setSaveStatus("Preparing payload…");
        // CRITICAL: Warn if geometry lost during edit
        if (editingRouteId && geometryPoints.length === 0) {
            console.error("⚠️ GEOMETRY LOST! Edit mode but geometryPoints is empty.");
            if (!window.confirm("WARNING: Route geometry was lost. Saving will only use stop markers as the route path. Cancel to abort.")) {
                return;
            }
        }

        // CRITICAL: Debug what we're submitting
        console.log("🔍 SUBMIT ROUTE DEBUG", {
            mode: editingRouteId ? "EDIT" : "CREATE",
            editingRouteId,
            stopCount: normalizedStops.length,
            geometryCount: normalizedGeometry.length,
            geometrySource: geometryPoints.length > 0 ? "geometryPoints state" : "routeStops (FALLBACK)",
            stopsPreview: normalizedStops.map(s => ({ name: s.name, lat: s.lat.toFixed(4), lng: s.lng.toFixed(4) })),
            geometryFirst: normalizedGeometry.slice(0, 2),
            geometryLast: normalizedGeometry.slice(-2)
        });

        setSaveProgress(55);
        setSaveStatus("Saving route…");
        try {
            let response;

            if (editingRouteId) {
                response = await apiFetch(`/coordinator/routes/${editingRouteId}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            title: routeName.trim() || "Updated Route",
                            assignedDriverId: selectedDriver?.userId,
                            status: "active",
                            stops: normalizedStops.map((point, idx) => ({
                                name: point.name,
                                lat: point.lat,
                                lng: point.lng,
                                order: idx + 1
                        })),
                        geometryPoints: normalizedGeometry.map((point) => ({
                            lat: point.lat,
                            lng: point.lng
                        }))
                    })
                });
            } else {
                response = await apiFetch("/coordinator/import-route", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        username: selectedDriverForImport,
                        routeName: routeName.trim() || "Imported Route",
                        isPrimary: isPrimary,
                        stops: normalizedStops.map((point, idx) => ({
                            name: point.name,
                            lat: point.lat,
                            lng: point.lng,
                            order: idx + 1
                        })),
                        coordinates: normalizedGeometry
                    })
                });
            }

            setSaveProgress(75);
            setSaveStatus("Waiting for server…");

            if (response.ok) {
                setSaveProgress(90);
                setSaveStatus("Finalizing…");
                alert(editingRouteId ? "Route updated successfully!" : "Route imported and assigned successfully!");
                resetEditor();
                void fetchRoutes();
                if (onRefresh) void onRefresh();
            } else {
                const errorText = await response.text();
                let errorMessage = "Unknown error";

                try {
                    const errData = JSON.parse(errorText);
                    errorMessage = errData?.message || errorText || errorMessage;
                } catch {
                    errorMessage = errorText || errorMessage;
                }

                if (errorMessage.includes("<!DOCTYPE html>") || errorMessage.includes("<html>")) {
                    errorMessage = "Internal Server Error. Please check backend logs.";
                }

                alert(`Save failed: ${errorMessage}`);
            }
        } catch (err) {
            console.error("Error saving route:", err);
            alert(`Failed to save route: ${err.message}`);
        } finally {
            setSaveProgress(100);
            setSaveStatus("Done");
            setTimeout(() => {
                setImporting(false);
                setSaveProgress(0);
                setSaveStatus("");
            }, 800);
        }
    };

    if (routeStops.length > 0 || geometryPoints.length > 0) {
        return (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 25 }}>
                <div
                    style={{
                        background: "white",
                        padding: 25,
                        borderRadius: 16,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
                        border: "1px solid #f1f3f5"
                    }}
                >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <h3 style={{ margin: 0 }}>
                            {editingRouteId ? "Edit Route" : "Verify Route Points"}
                        </h3>
                        <div style={{ display: "flex", gap: 10 }}>
                            <button
                                onClick={resetEditor}
                                style={{
                                    padding: "8px 16px",
                                    background: "#f1f3f5",
                                    border: "none",
                                    borderRadius: 8,
                                    cursor: "pointer",
                                    fontWeight: 600
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={submitRoute}
                                disabled={importing}
                                style={{
                                    padding: "8px 16px",
                                    background: "#228be6",
                                    color: "white",
                                    border: "none",
                                    borderRadius: 8,
                                    cursor: "pointer",
                                    fontWeight: 600
                                }}
                            >
                                {importing ? "Saving..." : editingRouteId ? "Save Changes" : "Confirm & Assign"}
                            </button>
                        </div>
                    </div>
                    {saveProgress > 0 && (
                        <div style={{ marginBottom: 12 }}>
                            <div style={{ fontSize: 12, color: "#475569", marginBottom: 6, display: "flex", justifyContent: "space-between" }}>
                                <span>{saveStatus || "Saving route…"}</span>
                                {saveProgress > 0 && saveProgress < 100 && <span>{Math.max(5, Math.min(99, saveProgress))}%</span>}
                            </div>
                            <div style={{ width: "100%", height: 8, background: "#e2e8f0", borderRadius: 999, overflow: "hidden" }}>
                                <div
                                    style={{
                                        width: `${saveProgress || 10}%`,
                                        height: "100%",
                                        background: "linear-gradient(90deg, #3b82f6, #60a5fa)",
                                        transition: "width 180ms ease"
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    <div style={{ marginBottom: 15 }}>
                        <label style={{ display: "block", fontSize: 13, color: "#64748b", marginBottom: 5 }}>
                            Route Name
                        </label>
                        <input
                            type="text"
                            value={routeName}
                            onChange={(e) => setRouteName(e.target.value)}
                            style={{
                                width: "100%",
                                padding: 10,
                                borderRadius: 8,
                                border: "1px solid #dee2e6",
                                boxSizing: "border-box"
                            }}
                        />
                    </div>

                    <div style={{ marginBottom: 15 }}>
                        <label style={{ display: "block", fontSize: 13, color: "#64748b", marginBottom: 5 }}>
                            Assign Driver
                        </label>
                        <select
                            value={selectedDriverForImport}
                            onChange={(e) => setSelectedDriverForImport(e.target.value)}
                            style={{
                                width: "100%",
                                padding: 10,
                                borderRadius: 8,
                                border: "1px solid #dee2e6",
                                fontSize: 13
                            }}
                        >
                            <option value="">Select Driver</option>
                            {drivers.map((d) => (
                                <option key={d.username} value={d.username}>
                                    {d.fullName || d.username}
                                </option>
                            ))}
                        </select>
                    </div>

                    {!editingRouteId && (
                        <div style={{ marginBottom: 15, display: "flex", alignItems: "center", gap: 10 }}>
                            <input
                                type="checkbox"
                                id="isPrimary"
                                checked={isPrimary}
                                onChange={(e) => setIsPrimary(e.target.checked)}
                                style={{ width: 18, height: 18, cursor: "pointer" }}
                            />
                            <label htmlFor="isPrimary" style={{ fontSize: 13, color: "#475569", cursor: "pointer", fontWeight: 500 }}>
                                Set as Primary Route (Loads first for driver)
                            </label>
                        </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                            <input
                                type="checkbox"
                                id="mapEditToggle"
                                checked={isMapEditing}
                                onChange={(e) => setIsMapEditing(e.target.checked)}
                                style={{ width: 16, height: 16, cursor: "pointer" }}
                            />
                            <label htmlFor="mapEditToggle" style={{ fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
                                Enable Map Interaction (Click to Add / Drag to Move)
                            </label>
                        </div>
                        <button
                            onClick={handleAddPoint}
                            style={{
                                padding: "8px 14px",
                                background: "white",
                                border: "1px solid #dee2e6",
                                borderRadius: 8,
                                cursor: "pointer",
                                fontWeight: 600
                            }}
                        >
                            + Add Stop
                        </button>
                    </div>

                    <div style={{ maxHeight: "500px", overflowY: "auto", border: "1px solid #f1f3f5", borderRadius: 8 }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                            <thead style={{ position: "sticky", top: 0, background: "#f8f9fa", zIndex: 1 }}>
                            <tr style={{ textAlign: "left", borderBottom: "1px solid #dee2e6" }}>
                                <th style={{ padding: 10 }}>Name</th>
                                <th style={{ padding: 10 }}>Lat</th>
                                <th style={{ padding: 10 }}>Lng</th>
                                <th style={{ padding: 10 }}>Action</th>
                            </tr>
                            </thead>
                            <tbody>
                            {routeStops.map((p, idx) => (
                                <tr
                                    key={`${p.name || "point"}-${idx}`}
                                    draggable
                                    onDragStart={() => handleStopDragStart(idx)}
                                    onDragOver={handleStopDragOver}
                                    onDrop={() => handleStopDrop(idx)}
                                    style={{ borderBottom: "1px solid #f1f3f5", cursor: "grab" }}
                                >
                                    <td style={{ padding: 5 }}>
                                        <input
                                            type="text"
                                            value={p.name}
                                            onChange={(e) => handlePointChange(idx, "name", e.target.value)}
                                            style={{ width: "100%", border: "none", padding: 5, background: "transparent" }}
                                        />
                                    </td>
                                    <td style={{ padding: 5 }}>
                                        <input
                                            type="number"
                                            value={p.lat}
                                            onChange={(e) => handlePointChange(idx, "lat", e.target.value)}
                                            style={{ width: "90px", border: "none", padding: 5, background: "transparent" }}
                                        />
                                    </td>
                                    <td style={{ padding: 5 }}>
                                        <input
                                            type="number"
                                            value={p.lng}
                                            onChange={(e) => handlePointChange(idx, "lng", e.target.value)}
                                            style={{ width: "90px", border: "none", padding: 5, background: "transparent" }}
                                        />
                                    </td>
                                    <td style={{ padding: 5 }}>
                                        <button
                                            onClick={() => handleRemovePoint(idx)}
                                            style={{ border: "none", background: "none", color: "#ef4444", cursor: "pointer" }}
                                        >
                                            🗑️
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <MapContainer
                    previewPoints={previewMapPoints}
                    routeGeometry={geometryPoints}
                    isEditable={isMapEditing}
                    onStopsChange={(updatedStops) => {
                        setRouteStops(updatedStops);
                    }}
                />
            </div>
        );
    }

    return (
        <div
            style={{
                background: "white",
                padding: 30,
                borderRadius: 16,
                boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
                border: "1px solid #f1f3f5"
            }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 30 }}>
                <h3 style={{ margin: 0, fontWeight: 700 }}>Route Management</h3>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <select
                        value={selectedDriverForImport}
                        onChange={(e) => setSelectedDriverForImport(e.target.value)}
                        style={{ padding: "10px", borderRadius: 8, border: "1px solid #dee2e6", fontSize: 13 }}
                    >
                        <option value="">Select Driver to Assign</option>
                        {drivers.map((d) => (
                            <option key={d.username} value={d.username}>
                                {d.fullName || d.username}
                            </option>
                        ))}
                    </select>

                    <input
                        type="file"
                        ref={fileInputRef}
                        style={{ display: "none" }}
                        accept=".json,.geojson"
                        onChange={handleFileChange}
                    />

                    <button
                        onClick={handleImportClick}
                        disabled={importing}
                        style={{
                            padding: "10px 16px",
                            background: "white",
                            border: "1px solid #dee2e6",
                            borderRadius: 8,
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: 13,
                            display: "flex",
                            alignItems: "center",
                            gap: 8
                        }}
                    >
                        <span>📥</span> {importing ? "Importing..." : "Import Routes"}
                    </button>

                    <button
                        onClick={handleCreateRoute}
                        style={{
                            padding: "10px 20px",
                            background: "black",
                            color: "white",
                            border: "none",
                            borderRadius: 8,
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: 13,
                            display: "flex",
                            alignItems: "center",
                            gap: 8
                        }}
                    >
                        <span>+</span> Create Route
                    </button>
                </div>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                <tr style={{ borderBottom: "1px solid #f1f3f5", textAlign: "left" }}>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Route ID</th>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Route Name</th>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Driver</th>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Priority</th>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Status</th>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Stops</th>
                    <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Actions</th>
                </tr>
                </thead>
                <tbody>
                {loadingRoutes ? (
                    <tr>
                        <td colSpan="7" style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                            Loading routes...
                        </td>
                    </tr>
                ) : routes.length === 0 ? (
                    <tr>
                        <td colSpan="7" style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                            No routes found.
                        </td>
                    </tr>
                ) : (
                    routes.map((route) => (
                        <tr key={route.routeId} style={{ borderBottom: "1px solid #f8fafc" }}>
                            <td style={{ padding: "16px", fontSize: 14, fontWeight: 500 }}>
                                {route.routeId}
                            </td>
                            <td style={{ padding: "16px", fontSize: 14 }}>
                                {route.title || "Untitled Route"}
                            </td>
                            <td style={{ padding: "16px", fontSize: 14 }}>
                                <select
                                    value={route.driverUsername || ""}
                                    onChange={(e) => handleAssignDriverToRoute(route.routeId, e.target.value || null)}
                                    style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}
                                >
                                    <option value="">Unassigned</option>
                                    {drivers.map((d) => (
                                        <option key={d.username} value={d.username}>
                                            {d.fullName || d.username}
                                        </option>
                                    ))}
                                </select>
                            </td>
                            <td style={{ padding: "16px" }}>
                                {route.isPrimary ? (
                                    <span style={{
                                        background: "#dcfce7",
                                        color: "#166534",
                                        padding: "4px 8px",
                                        borderRadius: 6,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        textTransform: "uppercase"
                                    }}>
                                        Primary
                                    </span>
                                ) : (
                                    <button
                                        onClick={() => handleSetPrimary(route.routeId)}
                                        style={{
                                            background: "white",
                                            border: "1px solid #cbd5e1",
                                            padding: "4px 8px",
                                            borderRadius: 6,
                                            fontSize: 11,
                                            cursor: "pointer",
                                            color: "#64748b"
                                        }}
                                    >
                                        Make Primary
                                    </button>
                                )}
                            </td>
                            <td style={{ padding: "16px" }}>
                                    <span
                                        style={{
                                            padding: "4px 10px",
                                            borderRadius: 20,
                                            fontSize: 12,
                                            fontWeight: 600,
                                            background: (route.status || "").toLowerCase() === "active" ? "#dcfce7" : "#fef3c7",
                                            color: (route.status || "").toLowerCase() === "active" ? "#166534" : "#92400e"
                                        }}
                                    >
                                        {route.status || "Unknown"}
                                    </span>
                            </td>
                            <td style={{ padding: "16px", fontSize: 14 }}>
                                {route.stopCount ?? 0}
                            </td>
                            <td style={{ padding: "16px" }}>
                                <div style={{ display: "flex", gap: 10 }}>
                                    <button
                                        onClick={() => handleEditRoute(route)}
                                        style={{ border: "none", background: "none", cursor: "pointer", fontSize: 16 }}
                                    >
                                        ✏️
                                    </button>
                                    <button
                                        onClick={() => handleDeleteRoute(route.routeId)}
                                        style={{ border: "none", background: "none", cursor: "pointer", fontSize: 16 }}
                                    >
                                        🗑️
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))
                )}
                </tbody>
            </table>
        </div>
    );
}

function AuditTrail() {

    const [searchItem, setSearchItem] = useState("");
    const [filterField, setFilterField] = useState("All");
    const [filterValue, setFilterValue] = useState("All");

    const fieldLabels = {
        auditId: "Audit ID",
        timestamp: "Timestamp",
        user: "User",
        truckId: "Truck ID",
        action: "Action",
        details: "Details",
        status: "Status",
        All: "All"
    };

    const formattedLabel = (str) => fieldLabels[str] || str;

    const[logs, setLogs] = useState([]);
    const[loading, setLoading] = useState(true);
    const[error,setError] = useState("");

    useEffect(() => {
        const auditLogs = async () => {
            try {
                const response = await fetch("/api/audit");
                if(!response.ok) {
                    throw new Error("Failed to fetch audit logs");
                }
                const data = await response.json();
                setLogs(data);
            } catch(err) {
                setError(err.message);
            } finally {
                setLoading(false);
        }
    };

    auditLogs();
    }, []);

    const filterOptions = useMemo(() => {
        if (filterField === "All") return ["All"];

        return ["All", ...new Set(logs.map((log) => log[filterField])
                                      .filter((value) => value !== null && value !== undefined && value !== ""))];
    }, [filterField, logs]);

    const filteredLogs = useMemo(() => {
        return logs.filter((log) => {
          const matchSearch =
            (log.auditId || "").toLowerCase().includes(searchItem.toLowerCase()) ||
            (log.user || "").toLowerCase().includes(searchItem.toLowerCase()) ||
            (log.truckId || "").toLowerCase().includes(searchItem.toLowerCase()) ||
            (log.action || "").toLowerCase().includes(searchItem.toLowerCase()) ||
            (log.details || "").toLowerCase().includes(searchItem.toLowerCase()) ||
            (log.status || "").toLowerCase().includes(searchItem.toLowerCase());

          const matchFilter =
                      filterField === "All" ||
                      filterValue === "All" ||
                      log[filterField] === filterValue;

                  return matchSearch && matchFilter;
              });

          }, [logs, searchItem, filterField, filterValue]);

      const downloadAsPDF = () => {
        const pdf = new jsPDF({
            orientation: "landscape",
            unit: "pt",
            format: "a4"
        });

        pdf.setFontSize(18);
        pdf.text("Audit Trail Log", 40, 40);

        pdf.setFontSize(11);
        pdf.text(`Search: ${searchItem || "None"}`, 40, 62);
        pdf.text(`Field: ${formattedLabel(filterField)}`, 40, 78);
        pdf.text(`Value: ${filterValue}`, 40, 94);

        autoTable(pdf, {
        startY: 115,
              head: [["Audit ID", "Timestamp", "User", "Truck ID", "Action", "Details", "Status"]],
              body: filteredLogs.map((log) => [log.auditId, new Date(log.timestamp).toLocaleString(), log.user, log.truckId || "-", log.action, log.details, log.status,
              ]),
              styles: {fontSize: 8, cellPadding: 6, valign: "middle", overflow: "linebreak"},
              headStyles: {fillColor: [41, 128, 185],},
              columnStyles: {7: { cellWidth: 55 },},margin: { top: 20 },
              });
            pdf.save("audit-trail-report.pdf");
        };

    return (
        <div style={{ background: "white", padding: 30, borderRadius: 16, boxShadow: "0 4px 12px rgba(0,0,0,0.05)", border: "1px solid #f1f3f5" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 30 }}>
                <h3 style={{ margin: 0, fontWeight: 700 }}>Audit Trail & Compliance Log</h3>
                <button 
                    onClick={downloadAsPDF}
                    style={{ padding: "10px 16px", background: "white", border: "1px solid #dee2e6", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
                    <span>📤</span> Export (24 months)
                </button>
            </div>
            <div style={{ marginBottom: 20 }}>
                <input
                    type="text"
                    placeholder="Search audit logs..."
                    value = {searchItem}
                    onChange = {(item) => setSearchItem(item.target.value)}
                    style={{ width: "63%", padding: "12px 12px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#f8fafc", fontSize: 14 }}
                />

                <select
                    value={filterField}
                    onChange={(item) => {
                        setFilterField(item.target.value);
                        setFilterValue("All");
                    }}
                    style = {{padding: "12px 12px", borderRadius: 8, marginLeft: 15, border: "1px solid #e2e8f0", background: "#f8fafc", fontSize: 14 }}
                >
                    <option value="All">Filter By</option>
                        <option value="auditId">Audit ID</option>
                        <option value="truckId">Truck ID</option>
                        <option value="user">User</option>
                        <option value="action">Action</option>
                        <option value="status">Status</option>
                </select>

                <select
                    value={filterValue}
                    onChange={(item) => setFilterValue(item.target.value)}
                    disabled = {filterField === "All"}
                    style = {{padding: "12px 12px", borderRadius: 8, marginLeft: 15, border: "1px solid #e2e8f0", background: "#f8fafc", fontSize: 14 }}
                >

                    {filterOptions.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </select>


            </div>
            {loading && <p>Loading audit logs...</p>}
            {error && <p style={{ color: "red" }}>{error}</p>}
            {!loading && !error && (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                        <tr style={{ borderBottom: "1px solid #f1f3f5", textAlign: "left" }}>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>ID</th>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Timestamp</th>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>User</th>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Truck ID</th>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Action</th>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Details</th>
                            <th style={{ padding: "12px 16px", color: "#64748b", fontWeight: 600, fontSize: 13 }}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredLogs.map((log) => (
                            <tr key={log.auditId} style={{ borderBottom: "1px solid #f8fafc" }}>
                                <td style={{ padding: "16px", fontSize: 13, fontWeight: 600, color: "#475569" }}>{log.auditId}</td>
                                <td style={{ padding: "16px", fontSize: 13, color: "#64748b" }}>{new Date(log.timestamp).toLocaleString()}</td>
                                <td style={{ padding: "16px", fontSize: 13 }}>{log.user}</td>
                                <td style={{ padding: "16px", fontSize: 13 }}>{log.truckId || "-"}</td>
                                <td style={{ padding: "16px", fontSize: 13, fontWeight: 500 }}>{log.action}</td>
                                <td style={{ padding: "16px", fontSize: 13, color: "#64748b", maxWidth: "300px" }}>{log.details}</td>
                                <td style={{ padding: "16px" }}>
                                    <span style={{
                                        padding: "4px 10px",
                                        borderRadius: 20,
                                        fontSize: 12,
                                        fontWeight: 600,
                                        background: log.status === "Completed" ? "#dcfce7" : log.status === "Pending" ? "#fef3c7" : "#e0f2fe",
                                        color: log.status === "Completed" ? "#166534" : log.status === "Pending" ? "#92400e" : "#0369a1"
                                    }}>
                                        {log.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}

function AccountSettings({ username, setSession }) {
    const [info, setInfo] = useState({ username: "", securityQuestion: "", securityQuestionsSet: false });
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [form, setForm] = useState({ newUsername: username, password: "", question: "What was the name of your first pet?", answer: "" });

    const securityQuestions = [
        "What was the name of your first pet?",
        "What city were you born in?",
        "What is your mother’s maiden name?",
        "What was the make of your first car?",
        "What elementary school did you attend?",
        "What is the name of your childhood best friend?",
        "What street did you grow up on?",
        "What was your childhood nickname?",
    ];

    useEffect(() => {
        const load = async () => {
            try {
                const res = await apiFetch(`/user/account?username=${encodeURIComponent(username)}`);
                if (res.ok) {
                    const data = await res.json();
                    setInfo(data);
                    setForm(f => ({
                        ...f,
                        newUsername: data.username,
                        question: data.securityQuestion || securityQuestions[0]
                    }));
                }
            } catch (err) {
                console.error("Failed to load account:", err);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [username]);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setUpdating(true);
        try {
            const res = await apiFetch("/user/account/update", {
                method: "POST",
                body: JSON.stringify({
                    username,
                    ...form
                })
            });
            const data = await res.json();
            if (res.ok) {
                alert("Account updated successfully");
                if (data.username !== username) {
                    const newSession = { username: data.username };
                    localStorage.setItem("demoSession", JSON.stringify(newSession));
                    localStorage.setItem("username", data.username);
                    setSession(newSession);
                }
                setForm(f => ({ ...f, password: "", answer: "" }));
                setInfo(prev => ({
                    ...prev,
                    username: data.username,
                    securityQuestionsSet: !!(form.question && form.answer) || prev.securityQuestionsSet
                }));
            } else {
                alert(data.message || "Update failed");
            }
        } catch (err) {
            alert("Error updating account");
        } finally {
            setUpdating(false);
        }
    };

    if (loading) return <p>Loading account info...</p>;

    return (
        <div style={{ padding: 24, background: "white", borderRadius: 12, boxShadow: "0 4px 6px rgba(0,0,0,0.1)", maxWidth: 600 }}>
            <h2 style={{ marginBottom: 20 }}>Account Settings</h2>
            <form onSubmit={handleUpdate} style={{ display: "flex", flexDirection: "column", gap: 15 }}>
                <div>
                    <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Username</label>
                    <input
                        style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                        value={form.newUsername}
                        onChange={e => setForm({...form, newUsername: e.target.value})}
                        required
                    />
                </div>
                <div>
                    <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>New Password (optional)</label>
                    <input
                        type="password"
                        style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                        value={form.password}
                        onChange={e => setForm({...form, password: e.target.value})}
                        placeholder="Leave blank to keep current"
                    />
                </div>
                <hr style={{ margin: "10px 0", border: "0", borderTop: "1px solid #eee" }} />
                <div>
                    <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Security Question</label>
                    <select
                        style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                        value={form.question}
                        onChange={e => setForm({...form, question: e.target.value})}
                    >
                        {securityQuestions.map(q => <option key={q} value={q}>{q}</option>)}
                    </select>
                </div>
                <div>
                    <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Answer</label>
                    <input
                        type="text"
                        style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                        value={form.answer}
                        onChange={e => setForm({...form, answer: e.target.value})}
                        placeholder="Security answer"
                    />
                </div>
                <p style={{ fontSize: 13, color: info.securityQuestionsSet ? "#2b8a3e" : "#e03131" }}>
                    {info.securityQuestionsSet ? "✓ Security questions are set" : "✗ Security questions not set"}
                </p>
                <button
                    type="submit"
                    disabled={updating}
                    style={{
                        padding: "12px",
                        background: "#228be6",
                        color: "white",
                        border: "none",
                        borderRadius: 8,
                        cursor: "pointer",
                        fontWeight: "600",
                        marginTop: 10
                    }}
                >
                    {updating ? "Updating..." : "Save Changes"}
                </button>
            </form>
        </div>
    );
}

function UserManagement() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [newUser, setNewUser] = useState({ username: "", password: "", role: "driver", firstName: "", lastName: "", email: "", phoneNumber: ""});
    const [isCreating, setIsCreating] = useState(false);

    const fetchUsers = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await apiFetch("/coordinator/users");
            if (res.ok) {
                const data = await res.json();
                setUsers(Array.isArray(data) ? data : []);
            } else {
                setError("Failed to load users");
                setUsers([]);
            }
        } catch (err) {
            console.error("Fetch users error:", err);
            setError("Failed to connect to server");
            setUsers([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!newUser.username || !newUser.password || !newUser.firstName || !newUser.lastName || !newUser.phoneNumber)
        {
            alert("Fill in required fields");
            return;
        }
        if (newUser.phoneNumber && newUser.phoneNumber.length !== 10)
        {
            alert("Phone number must contain exactly 10 digits");
            return;
        }
        try {
            const res = await apiFetch("/coordinator/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newUser)
            });
            if (res.ok) {
                setNewUser({ username: "", password: "", role: "driver", firstName: "", lastName: "", phoneNumber: "" });
                setIsCreating(false);
                fetchUsers();
            } else {
                const data = await res.json().catch(() => ({}));
                alert(data.message || "Failed to create user");
            }
        } catch (err) {
            alert("Error creating user");
        }
    };

    const handleDelete = async (userId) => {
        if (!userId) return;
        if (!window.confirm("Are you sure you want to delete this user?")) return;
        try {
            const res = await apiFetch(`/coordinator/users/${userId}`, {
                method: "DELETE"
            });
            if (res.ok) {
                fetchUsers();
            } else {
                const data = await res.json().catch(() => ({}));
                alert(data.message || "Failed to delete user");
            }
        } catch (err) {
            alert("Error deleting user");
        }
    };

    const handleForceReset = async (username) => {
        if (!window.confirm(`Are you sure you want to force a password reset for ${username}? This will clear their security questions and require them to set a new password on their next login.`)) return;
        try {
            const res = await apiFetch("/admin/force-reset", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username })
            });
            const data = await res.json();
            if (res.ok) {
                alert(`Success! Temporary password for ${username} is: ${data.tempPassword}. Please provide this to the user.`);
                fetchUsers();
            } else {
                alert(data.message || "Failed to force reset");
            }
        } catch (err) {
            alert("Error during force reset");
        }
    };

    return (
        <div style={{ padding: 24, background: "white", borderRadius: 12, boxShadow: "0 4px 6px rgba(0,0,0,0.1)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <h2 style={{ margin: 0 }}>User Management</h2>
                <button
                    onClick={() => setIsCreating(true)}
                    style={{ padding: "10px 20px", background: "#228be6", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "600" }}
                >
                    + Add New User
                </button>
            </div>

            {isCreating && (
                <div style={{ marginBottom: 24, padding: 20, border: "1px solid #e9ecef", borderRadius: 8, background: "#f8f9fa", width: "100%", boxSizing: "border-box", overflow: "hidden" }}>
                    <h3 style={{ marginTop: 0 }}>Create New User</h3>
                    <form onSubmit={handleCreate} style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16, alignItems: "center", width:"100%" }}>
                        <input
                            placeholder="Username"
                            value={newUser.username}
                            onChange={e => setNewUser({...newUser, username: e.target.value})}
                            required
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box"}}
                        />
                        <input
                            type="password"
                            placeholder="Initial Password"
                            value={newUser.password}
                            onChange={e => setNewUser({...newUser, password: e.target.value})}
                            required
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box" }}
                        />
                        <select
                            value={newUser.role}
                            onChange={e => setNewUser({...newUser, role: e.target.value})}
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box" }}
                        >
                            <option value="driver">Driver</option>
                            <option value="coordinator">Coordinator</option>
                            <option value="admin">Admin</option>
                        </select>
                        <input
                            placeholder="First Name"
                            value={newUser.firstName}
                            onChange={e => setNewUser({...newUser, firstName: e.target.value})}
                            required
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box" }}
                        />
                        <input
                            placeholder="Last Name"
                            value={newUser.lastName}
                            onChange={e => setNewUser({...newUser, lastName: e.target.value})}
                            required
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box" }}
                        />
                        <input
                            type="email"
                            placeholder="Email"
                            value={newUser.email}
                            onChange={e => setNewUser({...newUser, email: e.target.value})}
                            required
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box" }}
                        />
                        <input
                            type="tel"
                                placeholder="Phone Number"
                                value={newUser.phoneNumber}
                                maxLength={10}
                                onChange={(e) => {const value = e.target.value.replace(/\D/g, ""); setNewUser({ ...newUser, phoneNumber: value });}}
                            required
                            style={{ padding: 10, borderRadius: 6, border: "1px solid #ced4da", width: "100%", boxSizing: "border-box" }}
                        />
                        <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "center", gap: 12, marginTop: 4 }}>
                        <button type="submit" style={{ padding: "10px 20px", background: "#40c057", color: "white", border: "none", borderRadius: 8, cursor: "pointer" }}>Save</button>
                        <button type="button" onClick={() => setIsCreating(false)} style={{ padding: "10px 20px", background: "#adb5bd", color: "white", border: "none", borderRadius: 8, cursor: "pointer" }}>Cancel</button>
                        </div>
                    </form>
                </div>
            )}

            {loading ? <p>Loading users...</p> : (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                        <tr style={{ textAlign: "left", borderBottom: "2px solid #f1f3f5" }}>
                            <th style={{ padding: 12 }}>Username</th>
                            <th style={{ padding: 12 }}>Role</th>
                            <th style={{ padding: 12 }}>Security Questions</th>
                            <th style={{ padding: 12 }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(u => (
                            <tr key={u.id} style={{ borderBottom: "1px solid #f1f3f5" }}>
                                <td style={{ padding: 12 }}>{u.username}</td>
                                <td style={{ padding: 12 }}><span style={{ textTransform: "capitalize", padding: "4px 8px", background: "#e7f5ff", color: "#228be6", borderRadius: 4, fontSize: 12, fontWeight: 600 }}>{u.role}</span></td>
                                <td style={{ padding: 12 }}>
                                    {u.securityQuestionsSet ?
                                        <span style={{ color: "#40c057" }}>✓ Set</span> :
                                        <span style={{ color: "#fa5252" }}>✗ Not Set</span>
                                    }
                                </td>
                                <td style={{ padding: 12, display: "flex", gap: 8 }}>
                                    <button
                                        onClick={() => handleForceReset(u.username)}
                                        style={{ padding: "6px 12px", background: "#f59f00", color: "white", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
                                    >
                                        Force Reset
                                    </button>
                                    <button
                                        onClick={() => handleDelete(u.id)}
                                        style={{ padding: "6px 12px", background: "#ff6b6b", color: "white", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
                                    >
                                        Delete
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}

function normalizePointNumber(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

function buildRouteCardStops(routeStops = [], weatherStops = []) {
    const safeRouteStops = Array.isArray(routeStops) ? routeStops : [];
    const safeWeatherStops = Array.isArray(weatherStops) ? weatherStops : [];

    return safeRouteStops.map((stop, index) => {
        const weatherStop = safeWeatherStops[index] || {};

        return {
            ...stop,
            id: stop.id ?? stop.order ?? index + 1,
            order: stop.order ?? stop.id ?? index + 1,
            lat: normalizePointNumber(stop.lat ?? stop.latitude),
            lng: normalizePointNumber(stop.lng ?? stop.longitude),
            name: stop.name || stop.address || `Stop ${index + 1}`,
            status: String(stop.status || weatherStop.status || "pending").toLowerCase(),
            temperature:
                weatherStop.temperature ??
                weatherStop.temp ??
                weatherStop.tempF ??
                weatherStop.temp_f ??
                "Not measured",
            temp:
                weatherStop.temp ??
                weatherStop.temperature ??
                weatherStop.tempF ??
                weatherStop.temp_f,
            tempF:
                weatherStop.tempF ??
                weatherStop.temperature ??
                weatherStop.temp ??
                weatherStop.temp_f,
            temp_f:
                weatherStop.temp_f ??
                weatherStop.tempF ??
                weatherStop.temperature ??
                weatherStop.temp,
            condition:
                weatherStop.condition ??
                weatherStop.conditionSummary ??
                weatherStop.condition_summary ??
                "No weather yet",
            conditionSummary:
                weatherStop.conditionSummary ??
                weatherStop.condition ??
                weatherStop.condition_summary ??
                "No weather yet",
            condition_summary:
                weatherStop.condition_summary ??
                weatherStop.conditionSummary ??
                weatherStop.condition ??
                "No weather yet",
            weatherCode: weatherStop.weatherCode ?? weatherStop.weather_code ?? 0,
            weather_code: weatherStop.weather_code ?? weatherStop.weatherCode ?? 0,
            windSpeed: weatherStop.windSpeed ?? weatherStop.wind_speed ?? 0,
            wind_speed: weatherStop.wind_speed ?? weatherStop.windSpeed ?? 0,
            uvSummary: weatherStop.uvSummary ?? weatherStop.uvIndex ?? "Normal"
        };
    });
}

export default function CoordinatorPage() {
    const navigate = useNavigate();
    const [session, setSession] = useState(() => {
        try {
            const rawSession = window.localStorage.getItem("demoSession");
            if (rawSession) {
                const parsed = JSON.parse(rawSession);
                return parsed && typeof parsed === "object" ? parsed : {};
            }
        } catch (err) {
            console.error("Failed to load session:", err);
        }
        return {};
    });

    const username = session.username || "Coordinator";
    const isSessionReady = useMemo(() => Object.keys(session).length > 0, [session]);

    const [usedTab, setUsedTab] = useState("Overview");
    const [stats, setStats] = useState(null);
    const [drivers, setDrivers] = useState([]);
    const [darkMode, setDarkMode] = useState(false);

    // Selected Driver state
    const [selectedDriver, setSelectedDriver] = useState(null);

    const handleSelectDriver = (driver) => {
        setSelectedDriver(driver);
        if (driver && driver.routeId) {
            setSelectedRouteId(driver.routeId);
        } else {
            setSelectedRouteId(null);
        }
    };

    const selectedDriverRef = useRef(null);
    const [selectedRouteId, setSelectedRouteId] = useState(null);
    const [routeDetailStops, setRouteDetailStops] = useState([]);
    const [routeWeatherStops, setRouteWeatherStops] = useState([]);
    const [routeOrigin, setRouteOrigin] = useState("");
    const [currentLocation, setCurrentLocation] = useState("");
    const [deliveryStops, setDeliveryStops] = useState([]);
    const [weatherRefreshKey, setWeatherRefreshKey] = useState(0);

    // Weather Monitor states
    const [currentTemperature, setCurrentTemperature] = useState(72);
    const [currentWeather, setCurrentWeather] = useState('Clear/Cloudy');
    const [uvIndex, setUVIndex] = useState("Normal");
    const [windSpeed, setWindSpeed] = useState(0);
    const [currentHeatAdvisory, setCurrentHeatAdvisory] = useState("Normal Conditions");

    const [isInitialLoading, setIsInitialLoading] = useState(true);


    const fetchData = useCallback(async (isInitial = false) => {
        try {
            if (isInitial) setIsInitialLoading(true);
            const statsRes = await apiFetch("/coordinator/stats");
            if (statsRes.ok) {
                const statsData = await statsRes.json();
                setStats(statsData);
            }

            const driversRes = await apiFetch("/coordinator/drivers");
            if (driversRes.ok) {
                const driversData = await driversRes.json();
                setDrivers(driversData);

                setSelectedDriver((prevSelectedDriver) => {
                    if (!prevSelectedDriver) {
                        return null;
                    }

                    const updated = driversData.find((d) => d.username === prevSelectedDriver.username);
                    if (updated) {
                        // Priority check: show isShowingPrimary routeId from update if it exists
                        if (updated.routeId !== prevSelectedDriver.routeId) {
                            setSelectedRouteId(updated.routeId);
                        }
                        return updated;
                    }

                    return prevSelectedDriver;
                });
            }
        } catch (err) {
            console.error("Failed to fetch coordinator data:", err);
        } finally {
            if (isInitial) setIsInitialLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!isSessionReady) {
            return;
        }

        if (!session.username) {
            navigate("/");
            return;
        }

        void fetchData(true);
        const interval = setInterval(() => {
            void fetchData(false);
            setWeatherRefreshKey(Date.now());
        }, 30000); // refresh every 30s
        return () => clearInterval(interval);
    }, [session.username, navigate, fetchData, isSessionReady]);

    useEffect(() => {
        if (selectedDriver) {
            // Priority: isShowingPrimary routeId from backend if present, else driver.routeId
            const rid = selectedDriver.routeId || null;
            setSelectedRouteId(rid);
        } else {
            setSelectedRouteId(null);
            setRouteOrigin("");
            setCurrentLocation("");
            setDeliveryStops([]);
            setRouteDetailStops([]);
            setRouteWeatherStops([]);
        }
    }, [selectedDriver]);

    useEffect(() => {
        selectedDriverRef.current = selectedDriver;
    }, [selectedDriver]);

    // When a driver is selected, fetch their route details
    useEffect(() => {
        if (!selectedDriver || !selectedRouteId) return;

        // Use the coordinator's username to authorize, but passing driver's routeId
        apiFetch(`/driver/route-map?username=${encodeURIComponent(username)}&routeId=${selectedRouteId}`)
            .then(res => res.json())
            .then(data => {
                if (data.stops && data.stops.length > 0) {
                    const uniqueStops = data.stops.filter((stop, index, array) => {
                        return index === array.findIndex((candidate) =>
                            String(candidate.order ?? "") === String(stop.order ?? "") &&
                            Number(candidate.lat ?? 0) === Number(stop.lat ?? 0) &&
                            Number(candidate.lng ?? 0) === Number(stop.lng ?? 0)
                        );
                    });

                    setRouteOrigin(uniqueStops[0].name || uniqueStops[0].address || "Unknown Origin");
                    const destinationName = uniqueStops[uniqueStops.length - 1].name || uniqueStops[uniqueStops.length - 1].address || "Destination";
                    setCurrentLocation(`In route to ${destinationName}`);

                    const mappedStops = uniqueStops.map((s, idx) => ({
                        id: s.id ?? s.order ?? idx + 1,
                        order: s.order ?? s.id ?? idx + 1,
                        lat: normalizePointNumber(s.lat ?? s.latitude),
                        lng: normalizePointNumber(s.lng ?? s.longitude),
                        name: s.name || s.address || `Stop ${idx + 1}`,
                        status: String(s.status || "pending").toLowerCase()
                    }));
                    setRouteDetailStops(mappedStops);
                } else {
                    setRouteOrigin("");
                    setCurrentLocation("");
                    setRouteDetailStops([]);
                }
            })
            .catch(err => console.error("Error fetching route map details:", err));

        // Fetch weather for that route
        apiFetch(`/driver/route-weather?username=${encodeURIComponent(username)}&routeId=${selectedRouteId}&stride=18`)
            .then(res => res.json())
            .then(data => {
                const weatherStops = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.points)
                        ? data.points
                        : Array.isArray(data?.stops)
                            ? data.stops
                            : [];

                setRouteWeatherStops(weatherStops);

                if (weatherStops.length > 0) {
                    const currentPoint = weatherStops[0];
                    const temp = Math.round(
                        currentPoint.tempF ??
                        currentPoint.temp_f ??
                        currentPoint.temperature ??
                        currentPoint.temp ??
                        0
                    );

                    setCurrentTemperature(temp);

                    if (temp >= 90) setCurrentHeatAdvisory("Heat Advisory Active (Critical)");
                    else if (temp >= 85) setCurrentHeatAdvisory("Hot Conditions - Stay Hydrated");
                    else if (temp >= 80) setCurrentHeatAdvisory("Warm Conditions");
                    else setCurrentHeatAdvisory("Normal Conditions");

                    setCurrentWeather(
                        currentPoint.conditionSummary ??
                        currentPoint.condition_summary ??
                        currentPoint.condition ??
                        "Clear/Cloudy"
                    );

                    setUVIndex(
                        currentPoint.uvSummary ??
                        currentPoint.uvIndex ??
                        "Normal"
                    );

                    const rawWind = currentPoint.windSpeed ?? currentPoint.wind_speed ?? 0;
                    const windMph = Math.round(Number(rawWind) * 0.621371);
                    setWindSpeed(Number.isFinite(windMph) ? windMph : 0);
                }
            })
            .catch(err => console.error("Error fetching route weather:", err));

    }, [selectedDriver, selectedRouteId, username, weatherRefreshKey]);

    useEffect(() => {
        if (!selectedRouteId || !routeDetailStops.length) {
            setDeliveryStops([]);
            return;
        }

        setDeliveryStops(buildRouteCardStops(routeDetailStops, routeWeatherStops));
    }, [selectedRouteId, routeDetailStops, routeWeatherStops]);

    const handleLogout = async () => {
        try {
            if (session.username) {
                await apiFetch("/audit/log", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        username: session.username,
                        action: "LOGOUT"
                    })
                });
            }
        } catch (err) {
            console.error("Logout audit failed:", err);
        } finally {
            localStorage.removeItem("demoSession");
            localStorage.removeItem("username");
            navigate("/");
        }
    };

    return (
        <>
            <TopBar
                className="override-color"
                dashboard="Coordinator Dashboard"
                username={username}
                onClickLogout={handleLogout}
                darkMode={darkMode}
                toggleDarkMode={setDarkMode}
                showTruckInfo={false}
            />

            <div className="dashboard-grid">
                <div className="full-width-column">
                    <NavigationBar usedTab={usedTab} setUsedTab={setUsedTab} />
                </div>

                {usedTab === "Overview" && (
                    <>
                        <div className="full-width-column">
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                                <div style={{ visibility: selectedDriver ? "visible" : "hidden" }}>
                                    <button
                                        onClick={() => handleSelectDriver(null)}
                                        style={{
                                            padding: "8px 16px",
                                            background: "white",
                                            border: "1px solid #e2e8f0",
                                            borderRadius: 8,
                                            cursor: "pointer",
                                            fontWeight: "600",
                                            fontSize: "13px",
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                            color: "#475569",
                                            boxShadow: "0 1px 2px rgba(0,0,0,0.05)"
                                        }}
                                    >
                                        <span>←</span> Back to Global View
                                    </button>
                                </div>
                            </div>
                            <InformationCards stats={stats} />
                        </div>

                        {/* LEFT COLUMN: MAP & ROUTE */}
                        <div className="left-column">
                            {
                                <MapContainer
                                    username={username}
                                    driverUsername={selectedDriver?.username}
                                    routeId={selectedRouteId}
                                    refreshKey={weatherRefreshKey}
                                    deliveryStops={deliveryStops}
                                    onRefresh={() => setWeatherRefreshKey(Date.now())}
                                    allActiveDrivers={drivers}
                                    onSelectDriver={handleSelectDriver}
                                    darkMode={darkMode}
                                /> }
                            {selectedDriver && (
                                <RouteCard
                                    routeOrigin={routeOrigin}
                                    currentLocation={currentLocation}
                                    deliveryStops={deliveryStops}
                                    darkMode={darkMode}
                                />
                            )}
                        </div>

                        {/* RIGHT COLUMN: DRIVER STATUS LIST ALWAYS VISIBLE */}
                        <div className="right-column">
                            <DriverStatus
                                drivers={drivers}
                                onSelectDriver={handleSelectDriver}
                                selectedDriver={selectedDriver}
                                weatherData={selectedDriver ? {
                                    temperature: currentTemperature,
                                    conditions: currentWeather,
                                    uvIndex: uvIndex,
                                    windSpeed: windSpeed,
                                    advisory: currentHeatAdvisory
                                } : null}
                                currentLocation={currentLocation}
                            />
                        </div>

                        <div className="full-width-column">
                            {!selectedDriver && (
                                <AlertFeed onSelectDriver={handleSelectDriver} />
                            )}
                        </div>
                    </>
                )}

                <div className="full-width-column">
                    {usedTab === "Route Management" && <RouteManagement drivers={drivers} onRefresh={fetchData} />}
                    {usedTab === "Audit Trail" && <AuditTrail />}
                    {usedTab === "User Management" && <UserManagement />}
                    {usedTab === "Account Settings" && <AccountSettings username={username} setSession={setSession} />}
                </div>
            </div>
        </>
    );
}
