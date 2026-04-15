import "./RouteCard.css"
import WeatherIcon from "./WeatherIcon";
import {FaRoute} from "react-icons/fa";

const DeliveryStops = ({
    id,
    name,
    status,
    temperature,
    tempF,
    temp_f,
    conditionSummary,
    condition_summary,
    weatherCode,
    weather_code,
    windSpeed,
    wind_speed,
    isFirst,
}) => {
    const getTemperatureClass = (temp) => {
        if (temp >= 90) return "critical";
        if (temp >= 85) return "hot";
        if (temp >= 80) return "warm";
        return "normal";
    };

    const getStatusClass = (status) => {
        if (status === "completed") return "completed";
        return "pending";
    };

    const resolvedTemp = temperature ?? tempF ?? temp_f;
    const resolvedCondition = conditionSummary ?? condition_summary ?? "No weather yet";
    const resolvedWeatherCode = weatherCode ?? weather_code ?? 0;
    const resolvedWindSpeed = windSpeed ?? wind_speed ?? 0;
    const numericTemp = Number(resolvedTemp);
    const tempClass = getTemperatureClass(numericTemp);
    const statusClass = getStatusClass(status);

    const stopIdLabel = `stop ${id || (isFirst ? 1 : "?")}`;
    const stopNameLabel = name;

    return (
        <div className={`delivery-stop ${statusClass}`}>
            <div className="delivery-left">
                <h3 className="stop-name">{stopNameLabel}</h3>
                <p className="stop-num" style={{ fontSize: '0.75rem', opacity: 0.8 }}>{stopIdLabel}</p>
            </div>
            <div className="delivery-right">
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '10px' }}>
                    <WeatherIcon code={resolvedWeatherCode} windSpeed={resolvedWindSpeed} size={14} />
                    <p className="stop-condition" style={{ margin: 0, whiteSpace: 'nowrap' }}>{resolvedCondition}</p>
                    {resolvedWindSpeed !== undefined && <span style={{ fontSize: '0.75rem', color: '#666', marginLeft: '4px' }}>({Math.round(Number(resolvedWindSpeed) * 0.621371)} mph)</span>}
                </div>
                <h3 className={`stop-temp ${tempClass}`}>{Number.isFinite(numericTemp) ? `${Math.round(numericTemp)}°F` : "No weather yet"}</h3>
                <p className="stop-status">{status}</p>
            </div>
        </div>
    );
};

export default function RouteCard({
    deliveryStops = [],
    routeOrigin = "Unknown",
    currentLocation = "Unknown",
    darkMode=false
}) {
    const stops = Array.isArray(deliveryStops) ? deliveryStops : [];

    return (
        <div className="route-container" style={{ backgroundColor:  darkMode ? "var(--card-bg)" : "white" }}>
            <header className="route-header">
                <FaRoute className="ping-img"/>
                <h3>Route Details</h3>
            </header>

            <main className="route-details">
                <h4>Origin</h4>
                <p>{routeOrigin}</p>

                <h4>Current Location</h4>
                <p>🔵 {currentLocation}</p>

                <h4>Delivery Stops</h4>
                <div className="stop-cards">
                    {stops.length === 0 && <p>No delivery stops available.</p>}
                    {stops.map((stop, index) => (
                        <DeliveryStops
                            key={stop.id ?? `${stop.name}-${index}`}
                            id={stop.id}
                            name={stop.name}
                            status={stop.status}
                            temperature={stop.temperature}
                            tempF={stop.tempF}
                            temp_f={stop.temp_f}
                            conditionSummary={stop.conditionSummary}
                            condition_summary={stop.condition_summary}
                            weatherCode={stop.weatherCode}
                            weather_code={stop.weather_code}
                            windSpeed={stop.windSpeed}
                            wind_speed={stop.wind_speed}
                            isFirst={index === 0}
                        />
                    ))}
                </div>
            </main>


        </div>
    )
}
