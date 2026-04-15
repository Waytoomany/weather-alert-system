import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiFetch } from "../lib/api";

import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const DefaultIcon = L.icon({
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -38],
    shadowSize: [41, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

function getMarkerColor(status) {
    if (status === "completed") return "#2e7d32"; // green when done
    return "#e53935"; // red while in-progress/pending
}

function getRiskColor(risk) {
    switch ((risk || "").toLowerCase()) {
        case "extreme":
        case "critical":
        case "r":
        case "red":
            return "#C65A5A";
        case "high":
        case "warning":
        case "y":
        case "yellow":
            return "#D4A017";
        case "medium":
        case "low":
        case "g":
        case "green":
        default:
            return "#3388ff"; // default route blue, unless elevated risk
    }
}

function getDemoRiskFromTemp(temp) {
    const value = Number(temp);
    if (!Number.isFinite(value)) return "g";
    if (value >= 90) return "r";
    if (value >= 80) return "y";
    return "g";
}


function createLeafletStyleStatusIcon(status) {
    const normalizedStatus = (status || "pending").toLowerCase();

    const filter = normalizedStatus === "completed"
        ? "hue-rotate(85deg) saturate(1.8) brightness(0.95)"
        : "hue-rotate(-60deg) saturate(3) brightness(0.95)";

    const html = `
    <div style="position: relative; width: 21px; height: 34px;">
      <img
        src="${markerShadow}"
        alt=""
        style="position: absolute; left: 0; top: 0; width: 34px; height: 34px; transform: translate(-6px, 0); pointer-events: none;"
      />
      <img
        src="${markerIcon}"
        alt="marker"
        style="position: absolute; left: 0; top: 0; width: 21px; height: 34px; filter: ${filter}; pointer-events: none;"
      />
    </div>
  `;

    return L.divIcon({
        className: "leaflet-status-marker",
        html,
        iconSize: [21, 34],
        iconAnchor: [10, 34],
        popupAnchor: [1, -32],
    });
}


function hasValidCoords(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng);
}

function normalizeStopOrder(value) {
    if (value === undefined || value === null || value === "") return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

function findNearestPointIndex(points, targetLat, targetLng) {
    if (!Array.isArray(points) || points.length === 0) return -1;

    let bestIndex = -1;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (!hasValidCoords(p.lat, p.lng)) continue;

        const dLat = p.lat - targetLat;
        const dLng = p.lng - targetLng;
        const dist = dLat * dLat + dLng * dLng;

        if (dist < bestDistance) {
            bestDistance = dist;
            bestIndex = i;
        }
    }

    return bestIndex;
}

function snapGeometryToStops(geometry, deliveryStops) {
    if (!Array.isArray(geometry) || geometry.length <= 1) return geometry;
    if (!Array.isArray(deliveryStops) || deliveryStops.length === 0) return geometry;

    const validStops = [...deliveryStops]
        .filter((stop) => hasValidCoords(stop?.lat, stop?.lng))
        .sort((a, b) => {
            const aOrder = normalizeStopOrder(a.order ?? a.id) ?? Number.MAX_SAFE_INTEGER;
            const bOrder = normalizeStopOrder(b.order ?? b.id) ?? Number.MAX_SAFE_INTEGER;
            return aOrder - bOrder;
        });

    if (validStops.length === 0) return geometry;

    const snappedGeometry = [...geometry];
    let searchStartIndex = 0;

    validStops.forEach((stop, stopIdx) => {
        let bestIndex = -1;
        let bestDistance = Number.POSITIVE_INFINITY;

        for (let i = searchStartIndex; i < snappedGeometry.length; i++) {
            const point = snappedGeometry[i];
            if (!hasValidCoords(point?.lat, point?.lng)) continue;

            const dLat = point.lat - stop.lat;
            const dLng = point.lng - stop.lng;
            const dist = dLat * dLat + dLng * dLng;

            if (dist < bestDistance) {
                bestDistance = dist;
                bestIndex = i;
            }
        }

        if (bestIndex === -1) return;

        snappedGeometry[bestIndex] = {
            ...snappedGeometry[bestIndex],
            lat: stop.lat,
            lng: stop.lng,
        };

        if (stopIdx === 0) {
            snappedGeometry[0] = {
                ...snappedGeometry[0],
                lat: stop.lat,
                lng: stop.lng,
            };
        }

        if (stopIdx === validStops.length - 1) {
            snappedGeometry[snappedGeometry.length - 1] = {
                ...snappedGeometry[snappedGeometry.length - 1],
                lat: stop.lat,
                lng: stop.lng,
            };
        }

        searchStartIndex = Math.min(bestIndex + 1, snappedGeometry.length - 1);
    });

    return snappedGeometry;
}

export default function Map({
                                username,
                                driverUsername,
                                routeId,
                                refreshKey,
                                deliveryStops,
                                allActiveDrivers,
                                onSelectDriver,
                                previewPoints,
                                // New editable markers
                                isEditable = false,
                                onStopsChange,
                                // DEMO MODE INTERACTION
                                isDemoMode,
                                demoTemperature,
                                setDemoTemperature,
                                demoLocation,
                                setDemoLocation,
                                routeGeometry = [],
                                weatherPoints = [],
                                fitOnRouteChange = true,
                                showWeatherSegments = true,
                            }) {
    const mapDivRef = useRef(null);
    const mapRef = useRef(null);

    const lastRoutedRouteIdRef = useRef(null);

    const markersRef = useRef([]);
    const globalMarkersRef = useRef([]);
    const driverMarkerRef = useRef(null);
    const previewMarkersRef = useRef([]);

    const routeLayersRef = useRef([]);
    const geometryRef = useRef([]); // Store geometry to avoid refetching on weather update
    const routeWeatherPointsRef = useRef([]);
    const lastWeatherRouteIdRef = useRef(null);
    const lastWeatherFetchRef = useRef(0);
    const WEATHER_REFRESH_MS = 15 * 60 * 1000;
    const MAX_ROUTE_WEATHER_POINTS = 18;

    const [status, setStatus] = useState("idle");
    const [message, setMessage] = useState("");
    const [lastRefresh, setLastRefresh] = useState(0);
    const hasExternalGeometry = Array.isArray(routeGeometry) && routeGeometry.length > 0;
    const hasExternalWeatherPoints = Array.isArray(weatherPoints) && weatherPoints.length > 0;

    useEffect(() => {
        const interval = setInterval(() => {
            setLastRefresh((prev) => prev + 1);
        }, WEATHER_REFRESH_MS);

        return () => {
            clearInterval(interval);
        };
    }, []);

    useEffect(() => {
        if (mapRef.current) return;
        if (!mapDivRef.current) return;

        const map = L.map(mapDivRef.current, {
            center: [39.0, -80.0],
            zoom: 5,
            zoomControl: true,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap",
        }).addTo(map);

        mapRef.current = map;

        return () => {
            try {
                map.remove();
            } catch {
                console.error("Map cleanup failed");
            }
            mapRef.current = null;
        };
    }, []);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        // Map click listener for adding markers in edit mode OR demo mode
        const onMapClick = async (e) => {
            const { lat, lng } = e.latlng;

            if (isEditable && onStopsChange) {
                console.log("[EDIT_MODE] Map clicked at:", lat, lng);
                const newStop = {
                    name: `Stop ${previewPoints ? previewPoints.length + 1 : 1}`,
                    lat: Number(lat.toFixed(6)),
                    lng: Number(lng.toFixed(6))
                };
                const updatedStops = previewPoints ? [...previewPoints, newStop] : [newStop];
                onStopsChange(updatedStops);
                return;
            }

            if (!isDemoMode) return;
            console.log("[DEMO_MODE_INTERACTION] Map clicked at:", lat, lng);

            const snapSource = geometryRef.current.length > 0
                ? geometryRef.current
                : routeWeatherPointsRef.current;

            let nextLocation = { lat, lng };
            const snappedIndex = findNearestPointIndex(snapSource, lat, lng);
            if (snappedIndex >= 0) {
                nextLocation = {
                    lat: snapSource[snappedIndex].lat,
                    lng: snapSource[snappedIndex].lng,
                };
            }

            // Update demo location snapped to the route when possible
            if (setDemoLocation) {
                setDemoLocation(nextLocation);
            }

            // Do not fetch live weather here. Demo mode should stay client-side.
            // so clicks do not spam the backend weather endpoint.
            if ((demoTemperature === undefined || demoTemperature === null || demoTemperature === "") && setDemoTemperature) {
                setDemoTemperature(72);
            }
        };

        map.on("click", onMapClick);
        return () => {
            map.off("click", onMapClick);
        };
    }, [isDemoMode, isEditable, previewPoints, onStopsChange, setDemoLocation, setDemoTemperature, demoTemperature]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        previewMarkersRef.current.forEach((m) => {
            try {
                m.remove();
            } catch {
                console.error("Failed to remove preview marker");
            }
        });
        previewMarkersRef.current = [];

        const markerPoints = Array.isArray(previewPoints) ? previewPoints : [];
        const geometryPoints = Array.isArray(routeGeometry) ? routeGeometry : [];
        const shouldAutoFitPreview = fitOnRouteChange && !isEditable;
        const linePoints = geometryPoints.length > 1 ? geometryPoints : markerPoints;

        if (markerPoints.length > 0) {
            const bounds = L.latLngBounds([]);

            markerPoints.forEach((p, idx) => {
                if (hasValidCoords(p.lat, p.lng)) {
                    const marker = L.marker([p.lat, p.lng], {
                        title: p.name || `Point ${idx + 1}`,
                        draggable: isEditable
                    })
                        .addTo(map)
                        .bindPopup(
                            `<b>${p.name || `Point ${idx + 1}`}</b><br/>Lat: ${p.lat}<br/>Lng: ${p.lng}`
                        );

                    if (isEditable && onStopsChange) {
                        marker.on('dragstart', () => {
                            map.dragging.disable();
                        });

                        marker.on('dragend', (event) => {
                            map.dragging.enable();
                            const draggedMarker = event.target;
                            const position = draggedMarker.getLatLng();
                            const updatedStops = [...markerPoints];
                            updatedStops[idx] = {
                                ...updatedStops[idx],
                                lat: Number(position.lat.toFixed(6)),
                                lng: Number(position.lng.toFixed(6))
                            };
                            onStopsChange(updatedStops);
                        });

                        // Quick reorder: click to swap with first; if already first, swap with last
                        marker.on('click', () => {
                            if (markerPoints.length < 2) return;
                            const updatedStops = [...markerPoints];
                            if (idx === 0) {
                                const lastIndex = markerPoints.length - 1;
                                [updatedStops[0], updatedStops[lastIndex]] = [updatedStops[lastIndex], updatedStops[0]];
                            } else {
                                [updatedStops[0], updatedStops[idx]] = [updatedStops[idx], updatedStops[0]];
                            }
                            onStopsChange(updatedStops);
                        });
                    }

                    previewMarkersRef.current.push(marker);
                    bounds.extend(L.latLng(p.lat, p.lng));
                }
            });

            if (bounds.isValid() && shouldAutoFitPreview) {
                map.fitBounds(bounds, { padding: [50, 50] });
            }
        }

        const previewCoords = linePoints
            .filter((p) => hasValidCoords(p.lat, p.lng))
            .map((p) => [p.lat, p.lng]);

        if (previewCoords.length > 1) {
            const polyline = L.polyline(previewCoords, {
                color: "#3b82f6",
                weight: 3,
                dashArray: "5, 10",
            }).addTo(map);

            previewMarkersRef.current.push(polyline);
        }
    }, [previewPoints, routeGeometry, isEditable, onStopsChange, fitOnRouteChange]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        if (!routeId) {
            lastRoutedRouteIdRef.current = null;
        }

        globalMarkersRef.current.forEach((m) => {
            try {
                map.removeLayer(m);
            } catch {
                console.error("Failed to remove global marker");
            }
        });
        globalMarkersRef.current = [];

        if (allActiveDrivers && allActiveDrivers.length > 0) {
            allActiveDrivers.forEach((d) => {
                if (driverUsername && d.username === driverUsername) return;

                if (hasValidCoords(d.lat, d.lng)) {
                    let iconColor = "#27ae60";
                    if (d.tempF > 90) iconColor = "#c0392b";
                    else if (d.tempF > 80) iconColor = "#e67e22";

                    const customIcon = L.divIcon({
                        className: "custom-div-icon",
                        html: `<div style="background-color: ${iconColor}; width: 24px; height: 24px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px;">🚛</div>`,
                        iconSize: [24, 24],
                        iconAnchor: [12, 12],
                    });

                    const marker = L.marker([d.lat, d.lng], { icon: customIcon })
                        .addTo(map)
                        .bindPopup(`<b>${d.username}</b><br>Route: ${d.routeId}<br>Temp: ${d.tempF}°F`);

                    marker.on("click", () => {
                        if (onSelectDriver) {
                            onSelectDriver(d);
                        }
                    });

                    globalMarkersRef.current.push(marker);
                }
            });

            if (!routeId) {
                const validDriverPoints = allActiveDrivers
                    .filter((d) => hasValidCoords(d.lat, d.lng))
                    .map((d) => L.latLng(d.lat, d.lng));

                if (validDriverPoints.length > 0) {
                    const bounds = L.latLngBounds(validDriverPoints);
                    if (bounds.isValid()) {
                        map.fitBounds(bounds, { padding: [100, 100], maxZoom: 10 });
                    }
                }
            }
        }
    }, [allActiveDrivers, routeId, driverUsername, onSelectDriver]);

    useEffect(() => {
        let cancelled = false;
        const map = mapRef.current;
        if (!map) return;

        async function load() {
            if (!username || !routeId) {
                setStatus("idle");
                setMessage("No route selected");
                geometryRef.current = [];
                lastRoutedRouteIdRef.current = null;

                routeLayersRef.current.forEach((layer) => {
                    try {
                        map.removeLayer(layer);
                    } catch (err) {
                        console.error("Error removing route layer:", err);
                    }
                });
                routeLayersRef.current = [];

                markersRef.current.forEach((m) => {
                    try {
                        map.removeLayer(m);
                    } catch {
                        console.error("Failed to remove marker");
                    }
                });
                markersRef.current = [];

                return;
            }

            if (lastRoutedRouteIdRef.current !== routeId) {
                geometryRef.current = [];

                routeLayersRef.current.forEach((layer) => {
                    try {
                        map.removeLayer(layer);
                    } catch (e) {
                        console.error("Error removing old route layer:", e);
                    }
                });
                routeLayersRef.current = [];

                markersRef.current.forEach((m) => {
                    try {
                        map.removeLayer(m);
                    } catch (e) {
                        console.error("Error removing old stop marker:", e);
                    }
                });
                markersRef.current = [];
            }

            setStatus("loading");
            setMessage("");

            setTimeout(() => {
                try {
                    map.invalidateSize();
                } catch {
                    console.error("Map resize refresh failed");
                }
            }, 0);

            try {
                let geometry = [];
                let routeWeatherPoints = [];

                if (hasExternalGeometry) {
                    geometry = routeGeometry.filter((p) => hasValidCoords(p.lat, p.lng));
                    geometry = snapGeometryToStops(geometry, deliveryStops);
                    geometryRef.current = geometry;
                } else {
                    let cachedGeometry = geometryRef.current;

                    if (cachedGeometry.length === 0) {
                        const mapRes = await apiFetch(`/driver/route-map?username=${encodeURIComponent(username)}&routeId=${routeId}`);
                        if (cancelled) return;

                        if (!mapRes.ok) {
                            setStatus("error");
                            setMessage(`Failed to load route map (${mapRes.status})`);
                            return;
                        }

                        const mapData = await mapRes.json();
                        cachedGeometry = Array.isArray(mapData?.geometry) ? mapData.geometry : [];
                        geometryRef.current = cachedGeometry;
                    }

                    geometry = cachedGeometry.filter((p) => hasValidCoords(p.lat, p.lng));
                    geometry = snapGeometryToStops(geometry, deliveryStops);
                    geometryRef.current = geometry;
                }

                if (hasExternalWeatherPoints) {
                    routeWeatherPoints = weatherPoints
                        .map((p) => ({
                            ...p,
                            observedAt: p.observedAt ?? p["observed_at"] ?? p["observed"] ?? null,
                            refreshedAt:
                                p.refreshedAt ??
                                p["refreshed_at"] ??
                                p["checkedAt"] ??
                                p["checked_at"] ??
                                null,
                        }))
                        .filter((p) => hasValidCoords(p.lat, p.lng));
                } else {
                    const canUseCachedWeather =
                        lastWeatherRouteIdRef.current === routeId &&
                        Array.isArray(routeWeatherPointsRef.current) &&
                        routeWeatherPointsRef.current.length > 0;

                    if (canUseCachedWeather && (isDemoMode || demoLocation || demoTemperature !== undefined)) {
                        routeWeatherPoints = routeWeatherPointsRef.current.map((p) => ({ ...p }));
                    } else {
                        const geometryCount = geometry.length;
                        const stride = Math.max(1, Math.ceil(Math.max(geometryCount, 1) / MAX_ROUTE_WEATHER_POINTS));

                        const now = Date.now();
                        const shouldReuseCachedWeather =
                            canUseCachedWeather &&
                            refreshKey === 0 &&
                            now - lastWeatherFetchRef.current < WEATHER_REFRESH_MS;

                        if (shouldReuseCachedWeather) {
                            routeWeatherPoints = routeWeatherPointsRef.current.map((p) => ({ ...p }));
                        } else {
                            const weatherRes = await apiFetch(
                                `/driver/route-weather?username=${encodeURIComponent(username)}&routeId=${routeId}&stride=${stride}`
                            );
                            if (cancelled) return;

                            if (!weatherRes.ok) {
                                setStatus("error");
                                setMessage(`Failed to load route weather (${weatherRes.status})`);
                                return;
                            }

                            const weatherData = await weatherRes.json();
                            lastWeatherFetchRef.current = Date.now();

                            if (!Array.isArray(weatherData?.points)) {
                                setStatus("error");
                                setMessage("Weather response missing points[]");
                                return;
                            }

                            routeWeatherPoints = weatherData.points
                                .map((p) => ({
                                    ...p,
                                    observedAt: p.observedAt ?? p["observed_at"] ?? p["observed"] ?? null,
                                    refreshedAt:
                                        p.refreshedAt ??
                                        p["refreshed_at"] ??
                                        p["checkedAt"] ??
                                        p["checked_at"] ??
                                        null,
                                }))
                                .filter((p) => hasValidCoords(p.lat, p.lng));
                        }
                    }
                }

                routeWeatherPoints.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

                if (!(isDemoMode && demoLocation)) {
                    routeWeatherPointsRef.current = routeWeatherPoints.map((p) => ({ ...p }));
                    lastWeatherRouteIdRef.current = routeId;
                }

                if (isDemoMode && demoLocation && routeWeatherPoints.length > 0) {
                    const demoIndex = findNearestPointIndex(
                        routeWeatherPoints,
                        demoLocation.lat,
                        demoLocation.lng
                    );

                    if (demoIndex >= 0) {
                        const originalPoint = routeWeatherPoints[demoIndex];
                        const appliedTemp = Number.isFinite(Number(demoTemperature))
                            ? Number(demoTemperature)
                            : (originalPoint.tempF ?? originalPoint["temp_f"] ?? 72);
                        const demoRisk = getDemoRiskFromTemp(appliedTemp);
                        const startIndex = Math.max(0, demoIndex - 1);
                        const endIndex = Math.min(routeWeatherPoints.length - 1, demoIndex + 1);

                        for (let i = startIndex; i <= endIndex; i++) {
                            const point = routeWeatherPoints[i];
                            routeWeatherPoints[i] = {
                                ...point,
                                tempF: appliedTemp,
                                temp_f: appliedTemp,
                                riskLevel: demoRisk,
                                risk: demoRisk,
                                conditionSummary: `Demo override (${appliedTemp}°F)`,
                                observedAt: new Date().toISOString(),
                                refreshedAt: new Date().toISOString(),
                            };
                        }
                    }
                }

                if (fitOnRouteChange && lastRoutedRouteIdRef.current !== routeId) {
                    const fitSource = geometry.length > 0 ? geometry : routeWeatherPoints;
                    const routeBounds = L.latLngBounds(
                        fitSource.map((p) => L.latLng(p.lat, p.lng))
                    );
                    if (routeBounds.isValid()) {
                        map.fitBounds(routeBounds, { padding: [80, 80] });
                    }
                    lastRoutedRouteIdRef.current = routeId;
                }

                routeLayersRef.current.forEach((layer) => {
                    try {
                        map.removeLayer(layer);
                    } catch (err) {
                        console.error("Error removing route layer:", err);
                    }
                });
                routeLayersRef.current = [];

                markersRef.current.forEach((m) => {
                    try {
                        map.removeLayer(m);
                    } catch {
                        console.error("Failed to remove marker");
                    }
                });
                markersRef.current = [];

                // Avoid duplicative straight lines when geometry is only start or end
                const shouldDrawWeatherSegments = geometry.length > 2 && routeWeatherPoints.length > 0 && showWeatherSegments;

                if (shouldDrawWeatherSegments) {
                    const firstWp = routeWeatherPoints[0];
                    const headGeom = geometry
                        .filter((p) => {
                            const pOrder = p.order ?? p.point_order;
                            return pOrder < firstWp.order;
                        })
                        .sort((a, b) => (a.order ?? a.point_order ?? 0) - (b.order ?? b.point_order ?? 0))
                        .map((p) => [p.lat, p.lng]);

                    if (headGeom.length > 0) {
                        headGeom.push([firstWp.lat, firstWp.lng]);
                        const polyline = L.polyline(headGeom, {
                            color: getRiskColor(firstWp.riskLevel || firstWp.risk),
                            weight: 5,
                            opacity: 0.8,
                        }).addTo(map);
                        routeLayersRef.current.push(polyline);
                    }

                    for (let i = 0; i < routeWeatherPoints.length - 1; i++) {
                        const startWp = routeWeatherPoints[i];
                        const nextWp = routeWeatherPoints[i + 1];

                        const segmentGeom = geometry
                            .filter((p) => {
                                const pOrder = p.order ?? p.point_order;
                                return pOrder >= startWp.order && pOrder <= nextWp.order;
                            })
                            .sort((a, b) => (a.order ?? a.point_order ?? 0) - (b.order ?? b.point_order ?? 0))
                            .map((p) => [p.lat, p.lng]);

                        const finalCoords =
                            segmentGeom.length >= 2
                                ? segmentGeom
                                : [
                                      [startWp.lat, startWp.lng],
                                      [nextWp.lat, nextWp.lng],
                                  ];

                        const polyline = L.polyline(finalCoords, {
                            color: getRiskColor(startWp.riskLevel || startWp.risk),
                            weight: 5,
                            opacity: 0.8,
                        }).addTo(map);

                        routeLayersRef.current.push(polyline);
                    }

                    const lastWp = routeWeatherPoints[routeWeatherPoints.length - 1];
                    const tailGeom = geometry
                        .filter((p) => {
                            const pOrder = p.order ?? p.point_order;
                            return pOrder > lastWp.order;
                        })
                        .sort((a, b) => (a.order ?? a.point_order ?? 0) - (b.order ?? b.point_order ?? 0))
                        .map((p) => [p.lat, p.lng]);

                    if (tailGeom.length > 0) {
                        const finalTail = [[lastWp.lat, lastWp.lng], ...tailGeom];
                        const polyline = L.polyline(finalTail, {
                            color: getRiskColor(lastWp.riskLevel || lastWp.risk),
                            weight: 5,
                            opacity: 0.8,
                        }).addTo(map);
                        routeLayersRef.current.push(polyline);
                    }
                } else if (geometry.length > 0) {
                    const polyline = L.polyline(
                        geometry.map((p) => [p.lat, p.lng]),
                        {
                            color: "#3388ff",
                            weight: 5,
                            opacity: 0.8,
                        }
                    ).addTo(map);
                    routeLayersRef.current.push(polyline);
                }

                const formatTime = (isoStr) => {
                    if (!isoStr || isoStr === "N/A") return "N/A";
                    try {
                        const date = new Date(isoStr);
                        return date.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                        });
                    } catch {
                        return isoStr;
                    }
                };

                const kmhToMph = (kmh) => {
                    if (kmh === undefined || kmh === null) return 0;
                    return Math.round(kmh * 0.621371);
                };

                const visibleMarkerItems = [];

                const sortedStops = Array.isArray(deliveryStops)
                    ? [...deliveryStops].sort((a, b) => {
                          const aOrder = normalizeStopOrder(a.order ?? a.id) ?? Number.MAX_SAFE_INTEGER;
                          const bOrder = normalizeStopOrder(b.order ?? b.id) ?? Number.MAX_SAFE_INTEGER;
                          return aOrder - bOrder;
                      })
                    : [];

                // Only plot markers for actual delivery stops;
                sortedStops.forEach((stop, idx) => {
                    let matchedPoint = null;

                    const stopOrder = normalizeStopOrder(stop.order ?? stop.id);
                    if (stopOrder !== null) {
                        matchedPoint = routeWeatherPoints.find((p) => {
                            const pointOrder = normalizeStopOrder(p.order ?? p.point_order);
                            return pointOrder === stopOrder;
                        });
                    }

                    if (!matchedPoint && hasValidCoords(stop.lat, stop.lng)) {
                        matchedPoint = {
                            lat: stop.lat,
                            lng: stop.lng,
                            tempF: stop.tempF,
                            risk: stop.risk,
                            riskLevel: stop.riskLevel,
                        };
                    }

                    if (!matchedPoint) return;

                    const alreadyAdded = visibleMarkerItems.some((item) => {
                        const itemLat = item.point?.lat;
                        const itemLng = item.point?.lng;
                        return (
                            Math.abs(itemLat - matchedPoint.lat) < 0.0001 &&
                            Math.abs(itemLng - matchedPoint.lng) < 0.0001
                        );
                    });

                    if (alreadyAdded) return;

                    visibleMarkerItems.push({
                        point: matchedPoint,
                        stopInfo: {
                            ...stop,
                            label: `stop ${idx + 1}`,
                        },
                    });
                });

                visibleMarkerItems.forEach(({ point, stopInfo }, idx) => {
                    const stopName = stopInfo?.name || `Stop ${idx + 1}`;
                    const stopNumStr = stopInfo?.label || `stop ${idx + 1}`;
                    const displayLat = hasValidCoords(stopInfo?.lat, stopInfo?.lng) ? stopInfo.lat : point.lat;
                    const displayLng = hasValidCoords(stopInfo?.lat, stopInfo?.lng) ? stopInfo.lng : point.lng;
                    const topHeader = `<b>${stopName}</b><br/><span style="font-size: 0.85em; font-weight: normal; color: #666;">${stopNumStr}</span>`;

                    const stopStatus = (stopInfo?.status || "pending").toLowerCase();
                    const risk = point.riskLevel || point.risk;
                    const windSpeedMph = kmhToMph(point.windSpeed ?? point["wind_speed"]);

                    const popupHtml = `
            <div style="min-width:140px; font-family: inherit; line-height: 1.2; font-size: 11px;">
              <div style="font-size: 12px; margin-bottom: 4px; padding-bottom: 3px; border-bottom: 1px solid #eee;">
                ${topHeader}
              </div>
              <div style="margin-bottom: 2px;"><b>Conditions:</b> ${point.conditionSummary || "N/A"}</div>
              <div style="margin-bottom: 2px;"><b>Risk Level:</b> <span style="color: ${getRiskColor(risk)}; font-weight: bold;">${(risk || "Low").toUpperCase()}</span></div>
              <div style="margin-bottom: 2px;"><b>External Temp:</b> ${point.tempF ?? point["temp_f"] ?? "N/A"}°F</div>
              <div style="margin-bottom: 2px;"><b>UV Index:</b> ${point["uvSummary"] ?? point["uv_summary"] ?? "N/A"}</div>
              <div style="margin-bottom: 2px;"><b>Wind Speed:</b> ${windSpeedMph} mph</div>
              <div style="margin-bottom: 4px;"><b>Status:</b> <span style="color: ${
                  stopStatus === "completed" ? "#2e7d32" : "#1976d2"
              }; font-weight: bold; text-transform: capitalize;">${stopStatus}</span></div>
              <div style="opacity:.6; font-size:9px; border-top: 1px solid #eee; padding-top: 3px; margin-top: 3px;">
                Observed: ${formatTime(point.observedAt)} | Checked: ${formatTime(point.refreshedAt)}
              </div>
            </div>
          `;

                    const icon = createLeafletStyleStatusIcon(stopStatus);

                    const marker = L.marker([displayLat, displayLng], { icon })
                        .addTo(map)
                        .bindPopup(popupHtml)
                        .bindTooltip(`${stopNumStr} ${stopName}`, {
                            permanent: false,
                            direction: "top",
                            offset: [0, -32],
                        });

                    markersRef.current.push(marker);
                });

                setStatus("ok");
            } catch (err) {
                if (cancelled) return;
                console.error(err);
                setStatus("error");
                setMessage("Could not connect to server");
            }
        }

        void load();

        return () => {
            cancelled = true;
        };
    }, [
        username,
        routeId,
        refreshKey,
        lastRefresh,
        isDemoMode,
        demoLocation,
        demoTemperature,
        hasExternalGeometry,
        hasExternalWeatherPoints,
        fitOnRouteChange,
        showWeatherSegments,
        routeGeometry,
        weatherPoints,
        deliveryStops,
    ]);

    useEffect(() => {
        const map = mapRef.current;
        const targetUser = driverUsername || username;
        if (!map || !targetUser) return;

        const updateDriverMarker = async () => {
            // DEMO_MODE_INTERACTION
            if (isDemoMode && demoLocation) {
                const pos = [demoLocation.lat, demoLocation.lng];
                if (!driverMarkerRef.current) {
                    const truckIcon = L.divIcon({
                        className: "driver-marker",
                        html: `<div style="background: #e67e22; width: 18px; height: 18px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center;"><div style="width: 8px; height: 8px; background: white; border-radius: 50%;"></div></div>`,
                        iconSize: [24, 24],
                        iconAnchor: [12, 12],
                    });
                    driverMarkerRef.current = L.marker(pos, {
                        icon: truckIcon,
                        zIndexOffset: 1000,
                    }).addTo(map)
                      .bindPopup(`<b>Demo Driver / Weather Override</b><br>Lat: ${demoLocation.lat.toFixed(4)}<br>Lng: ${demoLocation.lng.toFixed(4)}<br>Temp: ${Number.isFinite(Number(demoTemperature)) ? Number(demoTemperature) : "N/A"}°F`);
                } else {
                    driverMarkerRef.current.setLatLng(pos);
                    driverMarkerRef.current.getPopup().setContent(`<b>Demo Driver / Weather Override</b><br>Lat: ${demoLocation.lat.toFixed(4)}<br>Lng: ${demoLocation.lng.toFixed(4)}<br>Temp: ${Number.isFinite(Number(demoTemperature)) ? Number(demoTemperature) : "N/A"}°F`);
                    // Update color to orange for demo
                    const element = driverMarkerRef.current.getElement();
                    if (element) {
                        const circle = element.querySelector('div');
                        if (circle) circle.style.background = "#e67e22";
                    }
                }
                return;
            }

            try {
                const res = await apiFetch(
                    `/driver/driver-location?username=${encodeURIComponent(targetUser)}`
                );

                if (res.ok) {
                    const data = await res.json();
                    if (data.ok && hasValidCoords(data.lat, data.lng)) {
                        const pos = [data.lat, data.lng];

                        if (!driverMarkerRef.current) {
                            const truckIcon = L.divIcon({
                                className: "driver-marker",
                                html: `<div style="background: #1976d2; width: 18px; height: 18px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center;"><div style="width: 8px; height: 8px; background: white; border-radius: 50%;"></div></div>`,
                                iconSize: [24, 24],
                                iconAnchor: [12, 12],
                            });

                            driverMarkerRef.current = L.marker(pos, {
                                icon: truckIcon,
                                zIndexOffset: 1000,
                            })
                                .addTo(map)
                                .bindPopup(
                                    `<b>Current Location: ${targetUser}</b><br>Lat: ${data.lat.toFixed(
                                        4
                                    )}<br>Lng: ${data.lng.toFixed(4)}`
                                );
                        } else {
                            driverMarkerRef.current.setLatLng(pos);
                        }
                    }
                }
            } catch (err) {
                console.error("Failed to update driver marker:", err);
            }
        };

        void updateDriverMarker();

        const interval = setInterval(() => {
            void updateDriverMarker();
        }, 15000);

        return () => {
            clearInterval(interval);
            if (driverMarkerRef.current && mapRef.current) {
                mapRef.current.removeLayer(driverMarkerRef.current);
                driverMarkerRef.current = null;
            }
        };
    }, [username, driverUsername, isDemoMode, demoLocation, demoTemperature]);

    return (
        <div style={{ position: "relative", height: "100%" }}>
            <div
                ref={mapDivRef}
                style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: 12,
                    overflow: "hidden",
                    border: "1px solid rgba(0,0,0,0.08)",
                }}
            />

            {status !== "ok" && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        pointerEvents: "none",
                        fontSize: 14,
                        color: "#666",
                        background: "rgba(255,255,255,0.7)",
                        borderRadius: 12,
                    }}
                >
                    {status === "loading" ? "Loading weather…" : message || "Map not ready"}
                </div>
            )}
        </div>
    );
}
