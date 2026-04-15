import "./TopBar.css"

export default function TopBar(props) {

    return (
        <div className="top-bar" style={{ backgroundColor: props.showTruckInfo ? "var(--card-bg)" : "white" }}>

            <header>
                <h3>{props.dashboard}</h3>
                <span>{props.username}</span>
            </header>

            <div className="header-buttons">

                <label className="toggle-switch" style={{ display: props.showTruckInfo ? "flex" : "none" }}>
                    <input type="checkbox" checked={props.darkMode} onChange={() => props.toggleDarkMode(!props.darkMode)} />
                    <span className="slider"> </span>
                </label>

                <button
                    className="account-button"
                    style={{ display: props.showTruckInfo ? "flex" : "none" }}
                    onClick={() => {
                        props.onClickAccount();
                        props.setTab();
                    }}

                >
                    Truck Information
                </button>

                <button
                    className="account-settings-button"
                    style={{ 
                        display: props.showAccountSettings ? "flex" : "none",
                        backgroundColor: "#6c757d",
                        color: "white",
                        border: "none",
                        padding: "8px 16px",
                        borderRadius: "5px",
                        cursor: "pointer",
                        fontSize: "14px",
                        fontWeight: "500",
                        transition: "background-color 0.2s"
                    }}
                    onClick={props.onClickAccountSettings}
                >
                    Account Settings
                </button>

                <button
                    className="logout-button"
                    style={{ border: props.showTruckInfo ? "1px solid var(--font-color)" : "1px solid black"}}
                    onClick={props.onClickLogout}
                >
                    Logout
                </button>
            </div>

        </div>
    )

}