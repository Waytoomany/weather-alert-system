import "./CriticalAlert.css"

export default function CriticalAlert({ message, externalTemp, advisory, action, onAcknowledge }) {
    return (
        <div className="critical-alert-banner">
            <div className="alert-main-content">
                <span className="alert-danger-icon">⚠️</span>
                <div className="alert-text-details">
                    <h2 className="alert-title">CRITICAL ALERT – {message}</h2>
                    <p className="alert-subtitle">
                        External: {externalTemp}°F – {advisory} in current zone
                    </p>
                    <p className="alert-action">Action: {action}</p>
                </div>
            </div>
            <button className="acknowledge-button" onClick={onAcknowledge}>
                <span className="check-circle-icon">✓</span> Acknowledge
            </button>
        </div>
    );
}
