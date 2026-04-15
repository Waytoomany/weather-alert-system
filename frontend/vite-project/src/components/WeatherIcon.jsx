import React from "react";

const WeatherIcon = ({ code, size = 16, style = {}, windSpeed = 0, className = "" }) => {
    // Mapping WMO codes to Emojis
    const getEmoji = (c, ws) => {
        // High wind priority
        if (ws >= 40) return "🌪️"; // High winds
        if (ws >= 20) return "💨"; // Windy

        if (c === 0) return "☀️"; // Clear
        if (c >= 1 && c <= 3) return "⛅"; // Partly cloudy
        if (c === 45 || c === 48) return "🌫️"; // Fog
        if (c >= 51 && c <= 57) return "🌧️"; // Drizzle or Freezing Drizzle
        if (c >= 61 && c <= 67) return "🌧️"; // Rain or Freezing Rain
        if (c >= 71 && c <= 77) return "❄️"; // Snow
        if (c >= 80 && c <= 82) return "🌦️"; // Rain showers
        if (c >= 85 && c <= 86) return "🌨️"; // Snow showers
        if (c >= 95) return "⛈️"; // Thunderstorm
        return "☁️"; // Default (Cloudy)
    };

    return (
        <span
            className={`weather-emoji-icon ${className}`.trim()}
            style={{
                fontSize: size,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
                ...style
            }}
            title={`Weather code: ${code ?? "N/A"}, Wind: ${windSpeed} km/h`}
            role="img"
            aria-label={`Weather icon for code ${code ?? "unknown"} and wind speed ${windSpeed} kilometers per hour`}
        >
            {getEmoji(code, windSpeed)}
        </span>
    );
};

export default WeatherIcon;
