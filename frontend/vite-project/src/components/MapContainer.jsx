import "./MapContainer.css";
import Map from "./Map";
import { CiLocationArrow1 } from "react-icons/ci";

export default function MapContainer({
    username,
    driverUsername,
    routeId,
    weatherRefreshKey,
    deliveryStops = [],
    onRefresh,
    allActiveDrivers = [],
    onSelectDriver,
    previewPoints = null,
    // New editable props
    isEditable = false,
    onStopsChange,
    darkMode,
    // frontend route/weather overlay support
    routeGeometry = [],
    weatherPoints = [],
    fitOnRouteChange = true,
    showWeatherSegments = true,
    // DEMO_MODE_INTERACTION
    isDemoMode,
    demoTemperature,
    setDemoTemperature,
    demoLocation,
    setDemoLocation
}) {
    const isPreviewMode = Array.isArray(previewPoints) && previewPoints.length > 0;

    return (
        <div
            className="map-container"
            style={{ backgroundColor: darkMode ? "var(--card-bg)" : "white" }}
        >
            <header className="map-header">
                <div style={{ display: "flex", alignItems: "center" }}>
                    <CiLocationArrow1 className="arrow-img" />
                    <h3>{isPreviewMode ? "Route Preview & Verification" : "Route Map & Weather Overlay"}</h3>
                </div>
                {onRefresh && !isPreviewMode && (
                    <button
                        type="button"
                        onClick={onRefresh}
                        className="refresh-button"
                    >
                        Refresh Weather
                    </button>
                )}
            </header>

            <main className="map-main">
                <Map
                    username={username}
                    driverUsername={driverUsername}
                    routeId={routeId}
                    refreshKey={weatherRefreshKey}
                    deliveryStops={deliveryStops}
                    allActiveDrivers={allActiveDrivers}
                    onSelectDriver={onSelectDriver}
                    previewPoints={previewPoints}
                    isEditable={isEditable}
                    onStopsChange={onStopsChange}
                    routeGeometry={routeGeometry}
                    weatherPoints={weatherPoints}
                    fitOnRouteChange={fitOnRouteChange}
                    showWeatherSegments={showWeatherSegments}
                    // DEMO_MODE_INTERACTION
                    isDemoMode={isDemoMode}
                    demoTemperature={demoTemperature}
                    setDemoTemperature={setDemoTemperature}
                    demoLocation={demoLocation}
                    setDemoLocation={setDemoLocation}
                />
            </main>
        </div>
    );
}