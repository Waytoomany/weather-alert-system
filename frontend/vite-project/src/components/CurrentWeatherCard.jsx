import "./CurrentWeatherCard.css"
import WeatherIcon from "./WeatherIcon";
import {FaThermometerHalf} from "react-icons/fa";

export default function CurrentWeatherCard({
    temperature = 0,
    advisory = "No advisory",
    safeRange = 80,
    criticalRange = 90,
    weatherCode,
    windSpeed = 0,
    conditions = "Unknown",
    index = "N/A"
}) {
    const getRangeClass = (temp) => {
        if (temp < 80) return "normal";
        if (temp < 85) return "warm";
        if (temp < 90) return "hot";
        return "critical";
    };

    const rangeClass = getRangeClass(temperature);

    return (
        <div className={`CurrentWeatherCard ${rangeClass}`}>
            <header>
                <FaThermometerHalf className="therm-img" />
                <h1>Current Weather Monitor</h1>
            </header>
            <main>
                <div className={`currentTemperature ${rangeClass}`}>
                    <h3>Current External Temperature</h3>
                    <p className="temperature" >{temperature}°F</p>
                    <p className="heat-advisory" >{advisory} </p>
                    <p>Safe Range: Below {safeRange}°F</p>
                    <p>Critical: Above {criticalRange}°F</p>
                </div>

                <div className="currentWeather">
                    <header>
                        <WeatherIcon code={weatherCode} windSpeed={windSpeed} size={28} />
                        <h3>Weather Conditions</h3>
                    </header>
                    <p>{conditions}</p>
                    <p>UV Index: {index}</p>
                    <p>Wind Speed: {windSpeed} mph</p>
                </div>

            </main>
        </div>
    )
}