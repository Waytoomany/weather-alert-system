import "./RecentAlertsCard.css"

export default function RecentAlertsCard({ alerts = [] }) {
    return (
        <div className="recent-alerts-card">
            <header className="alerts-header">
                <div style={{ display: "flex", alignItems: "center" }}>
                    <span className="alert-icon" aria-hidden="true">⚠️</span>
                    <h3>Recent Alerts</h3>
                </div>
            </header>
            <div className="alerts-body">
                {alerts.length === 0 ? (
                    <p className="alert-time">No recent alerts.</p>
                ) : alerts.map((alert) => (
                    <div key={alert.id ?? `${alert.title}-${alert.time}`} className={`alert-item ${alert.type || "info"}`}>
                        <div className="alert-content">
                            <p className="alert-title">{alert.title}</p>
                            <p className="alert-time">🕒 {alert.time || (alert.createdAt ? new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "N/A")}</p>
                        </div>
                        {alert.acknowledged && (
                            <div className="acknowledged-check" aria-label="Acknowledged">
                                <span className="check-icon" aria-hidden="true">✓</span>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
