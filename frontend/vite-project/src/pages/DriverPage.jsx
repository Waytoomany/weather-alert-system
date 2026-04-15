import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./DriverPage.css";
import TopBar from "../components/TopBar";
import MapContainer from "../components/MapContainer";
import CurrentWeatherCard from "../components/CurrentWeatherCard";
import RouteCard from "../components/RouteCard";
import QuickActionsCard from "../components/QuickActionsCard.jsx";
import CriticalAlert from "../components/CriticalAlert";
import RecentAlertsCard from "../components/RecentAlertsCard";
import { FaTemperatureHigh, FaTemperatureLow, FaTruck } from "react-icons/fa";
import { apiFetch } from "../lib/api";
import { GiHazardSign } from "react-icons/gi";
import { GoBlocked } from "react-icons/go";
import { MdOutlinePendingActions } from "react-icons/md";
import { CiSaveDown2 } from "react-icons/ci";
import { BsPersonBadgeFill, BsFillShieldLockFill, BsKeyFill } from "react-icons/bs";

export default function DriverPage() {
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState("Main Screen");
    const tabs = ["Main Screen", "Truck Information", "Account Settings"];

    const DriverNavigationBar = ({ usedTab, setUsedTab }) => {
        return (
            <div
                style={{
                    display: "inline-flex",
                    gap: 0,
                    padding: 4,
                    background: "#f1f3f5",
                    borderRadius: 25,
                    marginBottom: 20,
                    marginTop: 10,
                    marginLeft: 20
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
    };

    const [routes, setRoutes] = useState([]);
    const [selectedRouteId, setSelectedRouteId] = useState(null);
    const [currentWeatherRefreshKey, setCurrentWeatherRefreshKey] = useState(0);
    const [routeWeatherRefreshKey, setRouteWeatherRefreshKey] = useState(0);
    const CURRENT_WEATHER_REFRESH_MS = 5 * 60 * 1000;
    const ROUTE_WEATHER_REFRESH_MS = 15 * 60 * 1000;
    const MAX_ROUTE_WEATHER_POINTS = 18;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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
    const [sessionReady, setSessionReady] = useState(true);

    const [currentTemperature, setCurrentTemperature] = useState(72);
    const [isDemoMode, setIsDemoMode] = useState(false);
    const [demoTemperature, setDemoTemperature] = useState(72);
    const [demoLocation, setDemoLocation] = useState(null);
    const [currentWeather, setCurrentWeather] = useState("Clear/Cloudy");
    const [uvIndex, setUVIndex] = useState("Normal");
    const [windSpeed, setWindSpeed] = useState(0);
    const [currentHeatAdvisory, setCurrentHeatAdvisory] = useState("Normal Conditions");
    const [lastAlertLevel, setLastAlertLevel] = useState("normal");
    const [weatherCode, setWeatherCode] = useState(0);

    const [accountPopup, setAccountPopup] = useState(false);
    const [accountSettingsPopup, setAccountSettingsPopup] = useState(false);
    const [accountDotNumber, setDotNumber] = useState("");
    const [accountHighTemperature, setAccountHighTemperature] = useState("");
    const [accountLowTemperature, setAccountLowTemperature] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [legalName, setLegalName] = useState("");
    const [currentPhoneNumber, setCurrentPhoneNumber] = useState("");
    const [coordinatorPhoneNumber, setCoordinatorPhoneNumber] = useState("3044221765");
    const [securityQuestion, setSecurityQuestion] = useState("What was the name of your first pet?");
    const [securityAnswer, setSecurityAnswer] = useState("");
    const [securityQuestionsSet, setSecurityQuestionsSet] = useState(false);
    const [accountUpdateMessage, setAccountUpdateMessage] = useState("");
    const [accountUpdateError, setAccountUpdateError] = useState("");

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
    const [routeChangePopup, setRouteChangePopup] = useState(false);
    const [darkMode, setDarkMode] = useState(false);

    const [alerts, setAlerts] = useState([]);
    const [fetchingAlerts, setFetchingAlerts] = useState(false);

    const username = session?.username || "";

    const fetchAlerts = useCallback(async () => {
        if (!username) return;
        try {
            setFetchingAlerts(true);
            const res = await apiFetch(`/alerts?username=${encodeURIComponent(username)}`);
            if (res.ok) {
                const data = await res.json();
                setAlerts(data);
            }
        } catch (err) {
            console.error("Failed to fetch alerts:", err);
        } finally {
            setFetchingAlerts(false);
        }
    }, [username]);

    useEffect(() => {
        if (!username) return;
        fetchAlerts();
        const interval = setInterval(fetchAlerts, 30000);
        return () => clearInterval(interval);
    }, [username, fetchAlerts]);
    const [deliveryStops, setDeliveryStops] = useState([]);
    const [routeOrigin, setRouteOrigin] = useState("Loading...");
    const [currentLocation, setCurrentLocation] = useState("Loading...");

    const criticalRange = 90;
    const safeRange = 80;

    const normalizeNumericOrder = (value) => {
        const num = Number(value);
        return Number.isFinite(num) ? num : null;
    };

    const formatStopTemperature = (value) => {
        const num = Number(value);
        return Number.isFinite(num) ? Math.round(num) : null;
    };


    const logAudit = async (
        action,
        objectType = "USER",
        objectId = null,
        detail = ""
    ) => {
        try {
            if (!username) return;

            await apiFetch("/audit/log", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username,
                    action,
                    objectType,
                    objectId,
                    detail
                })
            });
        } catch (err) {
            console.error("Audit failed:", err);
        }
    };

    const fetchRoutes = useCallback(async (isInitial = false) => {
        if (!username) return;

        try {
            if (isInitial) setLoading(true);
            const res = await apiFetch(`/driver/routes?username=${encodeURIComponent(username)}`);
            const data = await res.json();

            if (Array.isArray(data)) {
                setRoutes(data);

                if (data.length > 0) {
                    setSelectedRouteId((prev) => {
                        if (prev && data.some((route) => route?.id === prev)) {
                            return prev;
                        }
                        return data[0]?.id ?? null;
                    });
                } else {
                    setSelectedRouteId(null);
                }

                setError("");
            } else {
                setRoutes([]);
                setSelectedRouteId(null);
                setError(data?.message || "Failed to load routes");
            }
        } catch (err) {
            console.error("Error fetching routes:", err);
            if (isInitial) {
                setRoutes([]);
                setSelectedRouteId(null);
                setError("Could not connect to server");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    }, [username]);

    useEffect(() => {
        if (!username) {
            // Re-check session in case it was set late (though we now init it in state)
            const rawSession = window.localStorage.getItem("demoSession");
            if (rawSession) {
                try {
                    const parsed = JSON.parse(rawSession);
                    if (parsed?.username) {
                        setSession(parsed);
                        return;
                    }
                } catch (e) {}
            }
            navigate("/");
            return;
        }

        void fetchRoutes(true);
        const interval = setInterval(() => {
            void fetchRoutes(false);
        }, 60000); // Poll routes every 60s
        return () => clearInterval(interval);
    }, [username, navigate, fetchRoutes]);

    useEffect(() => {
        if (!username) return;

        const loadAccount = async () => {
            try {
                const res = await apiFetch(`/user/account?username=${encodeURIComponent(username)}`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.securityQuestion) {
                        setSecurityQuestion(data.securityQuestion);
                    }
                    setSecurityQuestionsSet(data.securityQuestionsSet || false);
                }
            } catch (err) {
                console.error("Failed to load account settings:", err);
            }
        };

        loadAccount();
    }, [username]);

    const handleLogout = async () => {
        try {
            await logAudit("USER_LOGOUT", `Route ${selectedRouteId ?? "none"}`);
        } catch (err) {
            console.error("Logout audit failed:", err);
        } finally {
            localStorage.removeItem("demoSession");
            localStorage.removeItem("username");
            navigate("/");
        }
    };

    async function openAccount() {
        try {
            const res = await apiFetch(`/vehicles/by-user?username=${encodeURIComponent(username)}`);
            if (!res.ok) {
                console.log("No vehicle found for user");
                setDotNumber(0);
                setAccountHighTemperature(0);
                setAccountLowTemperature(0);
            } else {
                console.log("Vehicle is found for user!");
                const data = await res.json();
                setDotNumber(data.vehicleId ?? 0);
                setAccountHighTemperature(data.tempMaxF ?? 0);
                setAccountLowTemperature(data.tempMinF ?? 0);
            }
        } catch (err) {
            console.error("Failed to fetch vehicle info:", err);
        }


        setAccountPopup(true);
    }

    async function handleAccountChanges() {
        setAccountUpdateError("");
        setAccountUpdateMessage("");

        try {

            const accountRes = await apiFetch("/user/account/update", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username,
                    password: newPassword,
                    question: securityQuestion,
                    answer: securityAnswer
                })
            });

            const accountData = await accountRes.json();

            if (!accountRes.ok) {
                setAccountUpdateError(accountData.message || "Account update failed");
                return; // stop if this fails
            }

            setNewPassword("");
            setSecurityAnswer("");
            setSecurityQuestionsSet(
                !!(securityQuestion && securityAnswer) || securityQuestionsSet
            );

            const rawSession = window.localStorage.getItem("demoSession");
            if (rawSession) {
                const parsed = JSON.parse(rawSession);
                parsed.securityQuestionsSet = true;
                window.localStorage.setItem("demoSession", JSON.stringify(parsed));
            }

            const vehiclePayload = {
                vehicleId: Number(accountDotNumber),
                description: username,
                tempMinF: Number(accountLowTemperature) || 0,
                tempMaxF: Number(accountHighTemperature) || 0
            };

            console.log("Posting vehicle payload:", vehiclePayload);

            const vehicleRes = await apiFetch("/vehicles", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(vehiclePayload)
            });

            const createdVehicle = await vehicleRes.json();

            if (!vehicleRes.ok || !createdVehicle?.vehicleId) {
                console.error("Vehicle save failed:", createdVehicle);
                setAccountUpdateError("Vehicle save failed");
                return;
            }

            // Update UI with returned data
            setDotNumber(createdVehicle.vehicleId);
            setAccountHighTemperature(createdVehicle.tempMaxF);
            setAccountLowTemperature(createdVehicle.tempMinF);

            setAccountUpdateMessage("Account and vehicle updated successfully!");

            setTimeout(() => {
                setAccountUpdateMessage("");
            }, 3000);

        } catch (err) {
            console.error(err);
            setAccountUpdateError("Connection error");
        }
    }

    function handleRoutePopup() {
        setRouteChangePopup(true);
    }

    async function handleLowTempRequest() {
        if (!selectedRouteId) return;

        await logAudit(
            "REQUEST_ROUTE_CHANGE_LOW_TEMP",
            "ROUTE",
            String(selectedRouteId),
            "Driver requested route change due to low temperature"
        );
        setRouteChangePopup(false);
    }

    async function handleHighTempRequest() {
        if (!selectedRouteId) return;

        await logAudit(
            "REQUEST_ROUTE_CHANGE_HIGH_TEMP",
            "ROUTE",
            String(selectedRouteId),
            "Driver requested route change due to high temperature"
        );
        setRouteChangePopup(false);
    }

    async function handleHazardRequest() {
        if (!selectedRouteId) return;

        await logAudit(
            "REPORT_HAZARD",
            "ROUTE",
            String(selectedRouteId),
            "Driver reported a hazard on the route"
        );
        setRouteChangePopup(false);
    }

    async function handleBlockageRequest() {
        if (!selectedRouteId) return;

        await logAudit(
            "REPORT_BLOCKAGE",
            "ROUTE",
            String(selectedRouteId),
            "Driver reported a blockage on the route"
        );
        setRouteChangePopup(false);
    }

    const handleAcknowledgeAlert = async (alertId) => {
        try {
            const res = await apiFetch(`/alerts/${alertId}/acknowledge`, { method: "POST" });
            if (res.ok) {
                setAlerts((prev) =>
                    (prev || []).map((alert) =>
                        alert?.id === alertId ? { ...alert, acknowledged: true } : alert
                    )
                );
            }
        } catch (err) {
            console.error("Failed to acknowledge alert:", err);
        }
    };

    const activeAlert = (alerts || []).find(
        (a) => (a?.type === "critical" || a?.type === "warning") && !a?.acknowledged
    );

    // Play sound when a new unacknowledged alert appears
    useEffect(() => {
        if (activeAlert) {
            const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
            audio.play().catch(e => console.warn("Failed to play alert sound:", e));
        }
    }, [activeAlert?.id]);

    // FETCH ROUTE MAP DATA
    useEffect(() => {
        if (!username || !selectedRouteId) {
            setRouteOrigin("No Route Selected");
            setCurrentLocation("Select a route to begin");
            setDeliveryStops([]);
            return;
        }

        let cancelled = false;

        apiFetch(`/driver/route-map?username=${encodeURIComponent(username)}&routeId=${selectedRouteId}`)
            .then((res) => res.json())
            .then((data) => {
                if (cancelled) return;

                const stops = Array.isArray(data?.stops) ? data.stops : [];

                if (stops.length > 0) {
                    setRouteOrigin(stops[0]?.name || stops[0]?.address || "Unknown Origin");
                    setCurrentLocation(`In route to ${stops[stops.length - 1]?.name || "Destination"}`);

                    const mappedStops = stops.map((s, idx) => ({
                        id: s?.id ?? s?.order ?? idx,
                        order: s?.order ?? idx,
                        lat: s?.lat ?? s?.latitude ?? null,
                        lng: s?.lng ?? s?.longitude ?? null,
                        name: s?.name || s?.address || `Stop ${idx + 1}`,
                        status: String(s?.status || "pending").toLowerCase(),
                        temperature: null,
                        conditionSummary: "Loading...",
                        weatherCode: 0,
                        uvSummary: "Normal",
                        windSpeed: 0
                    }));

                    setDeliveryStops(mappedStops);
                } else {
                    setRouteOrigin("Unknown Origin");
                    setCurrentLocation("No route data available");
                    setDeliveryStops([]);
                }
            })
            .catch((err) => {
                if (cancelled) return;
                console.error("Error fetching route map details:", err);
                setRouteOrigin("Unknown Origin");
                setCurrentLocation("Could not load route details");
                setDeliveryStops([]);
            });

        return () => {
            cancelled = true;
        };
    }, [username, selectedRouteId]);

    // FETCH ROUTE WEATHER (LESS FREQUENTLY)
    useEffect(() => {
        if (!username || !selectedRouteId) return;

        let cancelled = false;
        const stride = MAX_ROUTE_WEATHER_POINTS;

        apiFetch(`/driver/route-weather?username=${encodeURIComponent(username)}&routeId=${selectedRouteId}&stride=${stride}`)
            .then((res) => res.json())
            .then((data) => {
                if (cancelled) return;

                const weatherPoints = Array.isArray(data?.points) ? data.points : [];
                if (weatherPoints.length === 0) return;

                setDeliveryStops((prevStops) => {
                    const stops = Array.isArray(prevStops) ? prevStops : [];

                    return stops.map((stop, index) => {
                        const stopOrder = normalizeNumericOrder(stop.order ?? stop.id);

                        let wp = weatherPoints.find((p) => {
                            const pointOrder = normalizeNumericOrder(p?.order ?? p?.point_order);
                            return stopOrder !== null && pointOrder === stopOrder;
                        });

                        if (!wp && index === 0 && weatherPoints.length > 0) {
                            wp = weatherPoints[0];
                        }

                        if (!wp && index === stops.length - 1 && weatherPoints.length > 0) {
                            wp = weatherPoints[weatherPoints.length - 1];
                        }

                        if (!wp && stop.lat !== null && stop.lng !== null) {
                            let bestPoint = null;
                            let bestDistance = Number.POSITIVE_INFINITY;

                            weatherPoints.forEach((p) => {
                                const lat = Number(p?.lat);
                                const lng = Number(p?.lng);
                                if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

                                const dLat = lat - Number(stop.lat);
                                const dLng = lng - Number(stop.lng);
                                const dist = dLat * dLat + dLng * dLng;

                                if (dist < bestDistance) {
                                    bestDistance = dist;
                                    bestPoint = p;
                                }
                            });

                            wp = bestPoint;
                        }

                        if (wp) {
                            return {
                                ...stop,
                                temperature: formatStopTemperature(wp.tempF ?? wp.temp_f),
                                tempF: wp.tempF ?? wp.temp_f ?? null,
                                risk: wp.riskLevel || wp.risk,
                                conditionSummary: wp.conditionSummary ?? wp.condition_summary ?? "N/A",
                                weatherCode: wp.weatherCode ?? wp.weather_code ?? 0,
                                uvSummary: wp.uvSummary ?? wp.uv_summary ?? "Normal",
                                windSpeed: wp.windSpeed ?? wp.wind_speed ?? 0
                            };
                        }

                        return {
                            ...stop,
                            temperature: stop.temperature ?? null,
                            conditionSummary: stop.conditionSummary || "Loading..."
                        };
                    });
                });

                const firstPoint = weatherPoints[0];
                if (firstPoint && !isDemoMode) {
                    const temp = Math.round(firstPoint.tempF ?? firstPoint.temp_f ?? 0);
                    setCurrentTemperature(temp);
                    setCurrentWeather(firstPoint.conditionSummary ?? firstPoint.condition_summary ?? "Clear/Cloudy");
                    setWeatherCode(firstPoint.weatherCode ?? firstPoint.weather_code ?? 0);
                    setUVIndex(firstPoint.uvSummary ?? firstPoint.uv_summary ?? "Normal");

                    const rawWind = firstPoint.windSpeed ?? firstPoint.wind_speed ?? 0;
                    const windMph = Math.round(Number(rawWind || 0) * 0.621371);
                    setWindSpeed(windMph);

                    setRoutes((prevRoutes) =>
                        (prevRoutes || []).map((r) =>
                            r?.id === selectedRouteId ? { ...r, currentTemp: temp } : r
                        )
                    );
                }
            })
            .catch((err) => {
                if (cancelled) return;
                console.error("Error fetching route weather for sidebar:", err);
            });

        return () => {
            cancelled = true;
        };
    }, [username, selectedRouteId, routeWeatherRefreshKey, isDemoMode]);

    // FETCH CURRENT WEATHER (MORE FREQUENTLY)
    useEffect(() => {
        if (!username) return;

        // For now using a hardcoded or default location if real-time tracking not enabled on web yet
        // In a real app we'd use navigator.geolocation
        const lat = 39.2904; // Baltimore example
        const lon = -76.6122;

        apiFetch(`/driver/current-weather?lat=${lat}&lon=${lon}`)
            .then(res => res.json())
            .then(data => {
                if (data.temperatureF !== undefined && !isDemoMode) {
                    setCurrentTemperature(data.temperatureF);
                    setCurrentWeather(data.condition || "Clear");
                    const numericWind = Number.parseFloat(String(data.wind || "0"));
                    setWindSpeed(Number.isFinite(numericWind) ? numericWind : 0);
                    setUVIndex(data.uvIndex || 0);
                }
            })
            .catch(err => console.error("Error fetching current weather:", err));

    }, [username, currentWeatherRefreshKey, isDemoMode]);

    useEffect(() => {
        if (isDemoMode) {
            setCurrentTemperature(demoTemperature);
        }
    }, [isDemoMode, demoTemperature]);


    useEffect(() => {
        const temp = Number(currentTemperature) || 0;

        if (temp >= 90) setCurrentHeatAdvisory("Heat Advisory Active (Critical)");
        else if (temp >= 85) setCurrentHeatAdvisory("Hot Conditions - Stay Hydrated");
        else if (temp >= 80) setCurrentHeatAdvisory("Warm Conditions");
        else setCurrentHeatAdvisory("Normal Conditions");

        const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        let currentLevel = "normal";

        if (temp >= criticalRange) currentLevel = "critical";
        else if (temp >= safeRange) currentLevel = "warm";

        if (currentLevel !== lastAlertLevel) {
            if (currentLevel === "critical" || currentLevel === "warm") {
                const alertType = currentLevel === "critical" ? "critical" : "warning";
                const alertTitle = currentLevel === "critical" 
                    ? `Critical: High Temp ${temp}°F` 
                    : `Warning: Warm Temp ${temp}°F`;
                
                apiFetch("/alerts", {
                    method: "POST",
                    body: JSON.stringify({
                        username,
                        title: alertTitle,
                        type: alertType
                    })
                }).then(res => {
                    if (res.ok) fetchAlerts();
                }).catch(err => console.error("Failed to create alert:", err));
            }

            setLastAlertLevel(currentLevel);
        }
    }, [currentTemperature, criticalRange, safeRange, lastAlertLevel]);

    useEffect(() => {
        const currentInterval = setInterval(() => {
            setCurrentWeatherRefreshKey(Date.now());
        }, CURRENT_WEATHER_REFRESH_MS);

        const routeInterval = setInterval(() => {
            setRouteWeatherRefreshKey(Date.now());
        }, ROUTE_WEATHER_REFRESH_MS);

        return () => {
            clearInterval(currentInterval);
            clearInterval(routeInterval);
        };
    }, [CURRENT_WEATHER_REFRESH_MS, ROUTE_WEATHER_REFRESH_MS]);

    const handleCall = (coordinatorPhoneNumber) => {
        window.location.href = `tel:${coordinatorPhoneNumber}`;
    };

    const handleMessage = (coordinatorPhoneNumber) => {
        window.location.href = `sms:${coordinatorPhoneNumber}`;
    };


    return (
        <div className={`driver-page ${darkMode ? "dark" : ""}`}>
            <div>
                <TopBar
                    dashboard="Driver Dashboard"
                    username={username}
                    onClickLogout={handleLogout}
                    onClickAccount={openAccount}
                    setTab={() => setActiveTab("Truck Information")}
                    onClickAccountSettings={() => setActiveTab("Account Settings")}
                    darkMode={darkMode}
                    toggleDarkMode={setDarkMode}
                    showTruckInfo={true}
                    showAccountSettings={true}
                />

                <DriverNavigationBar usedTab={activeTab} setUsedTab={setActiveTab} />

                {activeTab === "Main Screen" && (
                    <div className="dashboard-grid">
                        <div className="full-width-column">
                            {activeAlert && (
                                <CriticalAlert
                                    message={activeAlert.title}
                                    externalTemp={currentTemperature}
                                    advisory={currentHeatAdvisory}
                                    action={activeAlert.type === "critical" ? "Contact coordinator" : "Acknowledge warning"}
                                    onAcknowledge={() => handleAcknowledgeAlert(activeAlert.id)}
                                />
                            )}
                        </div>

                        <div className="left-column">
                            <MapContainer
                                username={username}
                                driverUsername={username}
                                routeId={selectedRouteId}
                                weatherRefreshKey={routeWeatherRefreshKey}
                                deliveryStops={deliveryStops || []}
                                onRefresh={() => setRouteWeatherRefreshKey(Date.now())}
                                darkMode={darkMode}
                                isDemoMode={isDemoMode}
                                demoTemperature={demoTemperature}
                                setDemoTemperature={setDemoTemperature}
                                demoLocation={demoLocation}
                                setDemoLocation={setDemoLocation}
                            />

                            <RouteCard
                                routeOrigin={routeOrigin}
                                currentLocation={currentLocation}
                                deliveryStops={deliveryStops || []}
                                darkMode = {darkMode}
                            />

                            {!loading && !error && (routes || []).length > 0 && (
                                <div className="assigned-routes-card">
                                    <header className="assigned-routes-header">
                                        <h3>Your Assigned Routes</h3>
                                    </header>

                                    <div className="assigned-routes-body">
                                        {(routes || []).map((route, index) => {
                                            const status = String(route?.status ?? "");
                                            const isActive = status.toLowerCase() === "active";
                                            const isSelected = route?.id === selectedRouteId;

                                            return (
                                                <button
                                                    key={route?.id}
                                                    onClick={() => {
                                                        if (route?.id !== selectedRouteId) {
                                                            setSelectedRouteId(route?.id);
                                                        }
                                                    }}
                                                    className={`route-item-button ${isSelected ? "selected" : ""}`}
                                                >
                                                    <div className="route-item-header">
                                                        <span className="route-id">Route #{index + 1}</span>
                                                        <span className={`route-status-badge ${isActive ? "active" : ""}`}>
                                                            {status || "unknown"}
                                                        </span>
                                                    </div>

                                                    <div className="route-item-details">
                                                        <p><strong>From:</strong> {route?.origin || "Unknown"}</p>
                                                        <p><strong>To:</strong> {route?.destination || "Unknown"}</p>
                                                        <p>
                                                            <strong>Temp:</strong> {route?.currentTemp ?? "N/A"}
                                                            {typeof route?.currentTemp === "number" ? "°F" : ""}
                                                        </p>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <p className="assigned-routes-tip">
                                        Tip: click a route card to switch what the map displays.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="right-column">
                            <CurrentWeatherCard
                                temperature={currentTemperature}
                                advisory={currentHeatAdvisory}
                                safeRange={safeRange}
                                criticalRange={criticalRange}
                                conditions={currentWeather}
                                weatherCode={weatherCode}
                                windSpeed={windSpeed}
                                index={uvIndex}
                            />

                            <QuickActionsCard
                                onClickRouteChange={handleRoutePopup}
                                callCoordinator={() => handleCall(coordinatorPhoneNumber)}
                                messageCoordinator={() => handleMessage(coordinatorPhoneNumber)}
                            />

                            <RecentAlertsCard
                                alerts={alerts || []}
                            />

                            {/* DEBUG CONSOLE */}
                            <div style={{
                                marginTop: "20px",
                                padding: "15px",
                                background: "var(--card-bg)",
                                borderRadius: "12px",
                                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                                border: "1px dashed #228be6"
                            }}>
                                <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#228be6" }}>Debug Console</h3>
                                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                    <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                                        <input
                                            type="checkbox"
                                            checked={isDemoMode}
                                            onChange={(e) => setIsDemoMode(e.target.checked)}
                                        />
                                        Enable Demo Mode
                                    </label>
                                    {/* DEMO MODE FLOATING PANEL */}
                                    {isDemoMode && (
                                        <div style={{
                                            position: "fixed",
                                            bottom: "20px",
                                            right: "20px",
                                            width: "280px",
                                            background: "white",
                                            borderRadius: "12px",
                                            boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
                                            border: "2px solid #228be6",
                                            padding: "15px",
                                            zIndex: 9999,
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "10px"
                                        }}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
                                                <h3 style={{ margin: 0, fontSize: "16px", color: "#228be6" }}>Demo Controls</h3>
                                                <button
                                                    onClick={() => setIsDemoMode(false)}
                                                    style={{
                                                        background: "none",
                                                        border: "none",
                                                        color: "#666",
                                                        cursor: "pointer",
                                                        fontSize: "18px",
                                                        padding: "0 5px"
                                                    }}
                                                >
                                                    ×
                                                </button>
                                            </div>

                                            <div style={{
                                                padding: "8px 10px",
                                                borderRadius: "8px",
                                                background: "rgba(34,139,230,0.08)",
                                                fontSize: "12px",
                                                color: "#1c4966"
                                            }}>
                                                <strong>Demo map controls:</strong> click a point on the route map to move the demo weather override.
                                                <div style={{ marginTop: "6px", fontWeight: "bold" }}>
                                                    Point: {demoLocation ? `${demoLocation.lat.toFixed(4)}, ${demoLocation.lng.toFixed(4)}` : "none selected"}
                                                </div>
                                            </div>

                                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                    <label style={{ fontSize: "14px", fontWeight: 600 }}>
                                                        Temp: {demoTemperature}°F
                                                    </label>
                                                    <input
                                                        type="number"
                                                        value={demoTemperature}
                                                        onChange={(e) => setDemoTemperature(Number(e.target.value))}
                                                        style={{
                                                            width: "60px",
                                                            padding: "4px",
                                                            borderRadius: "4px",
                                                            border: "1px solid #ddd",
                                                            fontSize: "13px"
                                                        }}
                                                    />
                                                </div>
                                                <input
                                                    type="range"
                                                    min="0"
                                                    max="120"
                                                    value={demoTemperature}
                                                    onChange={(e) => setDemoTemperature(Number(e.target.value))}
                                                    style={{ width: "100%", cursor: "pointer" }}
                                                />
                                                <div style={{ display: "flex", gap: "8px", marginTop: "5px" }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDemoLocation(null)}
                                                        style={{
                                                            flex: 1,
                                                            padding: "8px",
                                                            borderRadius: "6px",
                                                            border: "1px solid #d0d7de",
                                                            background: "white",
                                                            cursor: "pointer",
                                                            fontSize: "12px",
                                                            fontWeight: 600
                                                        }}
                                                    >
                                                        Clear Point
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <p style={{ fontSize: "12px", color: "#666", margin: 0 }}>
                                        Use this to test heat advisories, route coloring, and critical alerts.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === "Truck Information" && (
                    <div style={{ padding: "20px", maxWidth: "600px", margin: "0 auto" }}>
                        <div className="account-popup" style={{ position: "static", transform: "none", width: "100%", margin: "0" }}>
                            <header className="account-popup-header">
                                <h1>Truck Information</h1>
                            </header>

                            <form className="account-popup-form">
                                <label htmlFor="driverID">
                                    <BsPersonBadgeFill />
                                    Driver ID:
                                </label>
                                <input
                                    type="text"
                                    disabled={true}
                                    id="driverID"
                                    name="driverID"
                                    placeholder={username}
                                />

                                <label htmlFor="truckNumber">
                                    <FaTruck />
                                    USDOT Number:
                                </label>
                                <input
                                    type="text"
                                    id="truckNumber"
                                    name="truckNumber"
                                    placeholder="USDOT1523020"
                                    required={true}
                                    value={accountDotNumber}
                                    onChange={(e) => setDotNumber(e.target.value)}
                                />

                                <label htmlFor="criticalHighTemp">
                                    <FaTemperatureHigh style={{ color: "orange" }} className="btn-icon" />
                                    Critical High Temperature:
                                </label>
                                <input
                                    type="number"
                                    id="criticalHighTemp"
                                    name="criticalHighTemp"
                                    placeholder="97"
                                    required={true}
                                    value={accountHighTemperature}
                                    onChange={(e) => setAccountHighTemperature(e.target.value)}
                                />

                                <label htmlFor="criticalLowTemp">
                                    <FaTemperatureLow style={{ color: "lightblue" }} className="btn-icon" />
                                    Critical Low Temperature:
                                </label>
                                <input
                                    type="number"
                                    id="criticalLowTemp"
                                    name="criticalLowTemp"
                                    placeholder="10"
                                    required={true}
                                    value={accountLowTemperature}
                                    onChange={(e) => setAccountLowTemperature(e.target.value)}
                                />

                                {accountUpdateMessage && (
                                    <p style={{ color: "green", textAlign: "center", marginTop: "10px" }}>
                                        {accountUpdateMessage}
                                    </p>
                                )}
                                {accountUpdateError && (
                                    <p style={{ color: "red", textAlign: "center", marginTop: "10px" }}>
                                        {accountUpdateError}
                                    </p>
                                )}

                                <button
                                    className="save-info-button"
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        handleAccountChanges();
                                    }}
                                >
                                    <CiSaveDown2 />
                                    Update Truck Info
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("Main Screen")}
                                    style={{
                                        backgroundColor: "#f44336",
                                        color: "white",
                                        marginTop: "5px"
                                    }}
                                >
                                    Back to Main
                                </button>
                            </form>
                        </div>
                    </div>
                )}

                {activeTab === "Account Settings" && (
                    <div style={{ padding: "24px", maxWidth: "600px", margin: "0 auto", background: "var(--card-bg)", color: "var(--font-color)", borderRadius: 12, boxShadow: "0 4px 6px rgba(0,0,0,0.1)" }}>
                        <h2 style={{ marginBottom: 20 }}>Account Settings</h2>

                        <form style={{ display: "flex", flexDirection: "column", gap: 15 }}>
                            <div>
                                <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Username</label>
                                <input
                                    type="text"
                                    style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da", background: "#e9ecef" }}
                                    value={username}
                                    disabled
                                />
                            </div>

                            <div>
                                <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Legal Name</label>
                                <input
                                    type="text"
                                    style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                                    value={legalName}
                                    placeholder="Contact coordinator to set"
                                    disabled
                                />
                            </div>

                            <div>
                                <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Current Phone Number</label>
                                <input
                                    type="text"
                                    style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                                    value={currentPhoneNumber}
                                    onChange={(e) => setCurrentPhoneNumber(e.target.value)}
                                    placeholder="Enter your current phone number (###-###-####)"
                                />
                            </div>

                            <div>
                                <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>New Password (optional)</label>
                                <input
                                    type="password"
                                    style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Leave blank to keep current"
                                />
                            </div>

                            <hr style={{ margin: "10px 0", border: "0", borderTop: "1px solid #eee" }} />

                            <div>
                                <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Security Question</label>
                                <select
                                    style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                                    value={securityQuestion}
                                    onChange={(e) => setSecurityQuestion(e.target.value)}
                                >
                                    {securityQuestions.map(q => <option key={q} value={q}>{q}</option>)}
                                </select>
                            </div>

                            <div>
                                <label style={{ display: "block", marginBottom: 5, fontWeight: "600" }}>Answer</label>
                                <input
                                    type="text"
                                    style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #ced4da" }}
                                    value={securityAnswer}
                                    onChange={(e) => setSecurityAnswer(e.target.value)}
                                    placeholder="Security answer"
                                />
                            </div>

                            <p style={{ fontSize: 13, color: securityQuestionsSet ? "#2b8a3e" : "#e03131" }}>
                                {securityQuestionsSet ? "✓ Security questions are set" : "✗ Security questions not set"}
                            </p>

                            {accountUpdateMessage && (
                                <p style={{ color: "green", fontSize: 14, marginTop: 10 }}>
                                    {accountUpdateMessage}
                                </p>
                            )}
                            {accountUpdateError && (
                                <p style={{ color: "red", fontSize: 14, marginTop: 10 }}>
                                    {accountUpdateError}
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    handleAccountChanges();
                                }}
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
                                Save Changes
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab("Main Screen")}
                                style={{
                                    padding: "12px",
                                    backgroundColor: "#f44336",
                                    color: "white",
                                    border: "none",
                                    borderRadius: 8,
                                    cursor: "pointer",
                                    fontWeight: "600"
                                }}
                            >
                                Back to Main
                            </button>
                        </form>
                    </div>
                )}

                {routeChangePopup && (
                    <div className="route-change-overlay">
                        <div className="route-change-body">
                            <header className="route-change-header">
                                <MdOutlinePendingActions className="route-change-header-icon" />
                                <h3>Route Change Quick Actions</h3>
                            </header>

                            <div className="route-change-buttons">
                                <button onClick={handleLowTempRequest}>
                                    <FaTemperatureLow style={{ color: "lightblue" }} className="btn-icon" />
                                    Low Temperature
                                </button>

                                <button onClick={handleHighTempRequest}>
                                    <FaTemperatureHigh style={{ color: "orange" }} className="btn-icon" />
                                    High Temperature
                                </button>

                                <button onClick={handleHazardRequest}>
                                    <GiHazardSign style={{ color: "red" }} className="btn-icon" />
                                    Hazardous Road Conditions
                                </button>

                                <button onClick={handleBlockageRequest}>
                                    <GoBlocked style={{ color: "red" }} className="btn-icon" />
                                    Full Road Blockage
                                </button>
                            </div>

                            <button onClick={() => setRouteChangePopup(false)}>
                                Close
                            </button>
                        </div>
                    </div>
                )}

                {loading && <p className="dashboard-loading-msg">Loading routes...</p>}

                {!!error && (
                    <p style={{ color: "crimson", textAlign: "center", padding: "20px" }}>
                        {error}
                    </p>
                )}

                {!loading && !error && (routes || []).length === 0 && (
                    <p className="dashboard-loading-msg">No routes assigned currently.</p>
                )}
            </div>
        </div>
    );
}