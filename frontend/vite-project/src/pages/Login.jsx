import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";
import truckLogo from "../assets/icons/truckNew.png";

export default function Login({setLoggedIn}) {
    const navigate = useNavigate();

    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [errorMsg, setErrorMsg] = useState('')
    const [loading, setLoading] = useState(false)
    const [showPopUp, setShowPopUp] = useState(false)
    const [resetStep, setResetStep] = useState(1); // 1: username, 2: question, 3: success
    const [resetUsername, setResetUsername] = useState("");
    const [resetQuestion, setResetQuestion] = useState("");
    const [resetAnswer, setResetAnswer] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [resetError, setResetError] = useState("");
    const [resetLoading, setResetLoading] = useState(false);
    
    // Force Setup State
    const [forceSetup, setForceSetup] = useState(false);
    const [setupForm, setSetupForm] = useState({
        newPassword: "",
        confirmPassword: "",
        question: "What was the name of your first pet?",
        answer: ""
    });
    const [setupError, setSetupError] = useState("");
    const [setupLoading, setSetupLoading] = useState(false);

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

    const handleForceSetup = async (e) => {
        e.preventDefault();
        setSetupError("");
        
        if (setupForm.newPassword !== setupForm.confirmPassword) {
            setSetupError("Passwords do not match");
            return;
        }
        
        if (setupForm.newPassword.length < 6) {
            setSetupError("Password must be at least 6 characters");
            return;
        }

        if (!setupForm.answer.trim()) {
            setSetupError("Please provide an answer to the security question");
            return;
        }

        setSetupLoading(true);
        try {
            const session = JSON.parse(localStorage.getItem("demoSession") || "{}");
            const res = await fetch("/api/user/account/update", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: session.username,
                    password: setupForm.newPassword,
                    question: setupForm.question,
                    answer: setupForm.answer
                })
            });
            
            const data = await res.json();
            if (res.ok) {
                setForceSetup(false);
                // Update local session so we don't prompt again
                if (session.username) {
                    session.securityQuestionsSet = true;
                    localStorage.setItem("demoSession", JSON.stringify(session));
                }
                const role = session.role;
                if (role === "driver") navigate("/driver");
                else if (role === "coordinator") navigate("/coordinator");
                else navigate("/");
            } else {
                setSetupError(data.message || "Update failed");
            }
        } catch (err) {
            setSetupError("Connection error");
        } finally {
            setSetupLoading(false);
        }
    };

    const handleForgotPassword = async (e) => {
        if (e) e.preventDefault();
        setResetError("");
        setResetLoading(true);

        try {
            if (resetStep === 1) {
                const res = await fetch("/api/forgot-password/question", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username: resetUsername })
                });
                const data = await res.json();
                if (res.ok) {
                    setResetQuestion(data.question);
                    setResetStep(2);
                } else {
                    setResetError(data.message || "Failed to find user");
                }
            } else if (resetStep === 2) {
                const res = await fetch("/api/forgot-password/reset", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        username: resetUsername,
                        answer: resetAnswer,
                        newPassword: newPassword
                    })
                });
                const data = await res.json();
                if (res.ok) {
                    setResetStep(3);
                } else {
                    setResetError(data.message || "Incorrect answer or reset failed");
                }
            }
        } catch (err) {
            setResetError("Connection error. Try again later.");
        } finally {
            setResetLoading(false);
        }
    };

    const closePopUp = () => {
        setShowPopUp(false);
        setResetStep(1);
        setResetUsername("");
        setResetQuestion("");
        setResetAnswer("");
        setNewPassword("");
        setResetError("");
    };

    async function handleSubmit(e) {
        e.preventDefault();

        setErrorMsg("");
        setLoading(true);

        try {
            const res = await fetch("/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                cache: "no-store",
                body: JSON.stringify({ username, password }),
            });

            const data = await res.json().catch(() => null);

            if (!res.ok || !data?.ok) {
                setErrorMsg(data?.message ?? "Login failed");
                return;
            }

            localStorage.setItem("loggedIn", "true");
            setLoggedIn(true);

            // Stores session (helps trouble shoot)
            localStorage.setItem(
                "demoSession",
                JSON.stringify({ 
                    username: data.username, 
                    role: data.role,
                    forceReset: !!data.forceReset,
                    securityQuestionsSet: !!data.securityQuestionsSet
                })
            );

            //Audit Succesful Login
            fetch("/api/audit/log", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    username: data.username,
                    action: "LOGIN"
                })
            }).catch((auditErr) => {
                console.error("Audit log failed:", auditErr);
            });

            if (data.forceReset) {
                setForceSetup(true);
                return;
            }

            if (!data.securityQuestionsSet && data.role === "driver") {
                setForceSetup(true);
                return;
            }

            // redirect based on user role
            if (data.role === "driver") navigate("/driver");
            else if (data.role === "coordinator") navigate("/coordinator");
            else navigate("/"); // fallback
        } catch (err) {
            console.error("Login request failed:", err);
            setErrorMsg(err?.message || "Could not reach server. Is the backend running?");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login-page-container">
            <div className="login-card">
                <main>
                    <header className="login-header">
                        <img className="truck-logo" alt="Truck Icon" src={truckLogo}/>
                        <h2>Cold Chain Route Monitoring</h2>
                        <p>FSMA Compliant Temperature-Controlled Logistics Platform</p>
                    </header>

                    <form className="login-form" onSubmit={handleSubmit}>
                        <label htmlFor="username">Username </label>
                        <input
                            type="text"
                            id="username"
                            name="username"
                            placeholder="Enter username"
                            value={username}
                            autoComplete="username"
                            onChange={(e) => setUsername(e.target.value)}
                            required
                        />

                        <label htmlFor="password">Password </label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            placeholder="Enter password"
                            value={password}
                            autoComplete="current-password"
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />

                        {errorMsg && (
                            <p style={{color: "crimson", marginTop: 8}}>{errorMsg}</p>
                        )}

                        <button className="submit-button" type="submit" disabled={loading}>
                            {loading ? "Signing In..." : "Sign In"}
                        </button>
                        <button
                            className="forgot-password-button"
                            type="button"
                            onClick={() => setShowPopUp(true)}
                        >Forgot Password?
                        </button>
                    </form>

                    {showPopUp && (
                        <div className="popup-overlay">
                            <div className="popup">
                                <h2>Reset Password</h2>

                                {resetStep === 1 && (
                                    <form onSubmit={handleForgotPassword}>
                                        <p>Enter your username to begin.</p>
                                        <input
                                            type="text"
                                            placeholder="Username"
                                            value={resetUsername}
                                            onChange={(e) => setResetUsername(e.target.value)}
                                            required
                                            style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
                                        />
                                        {resetError && <p style={{ color: "red", fontSize: "14px" }}>{resetError}</p>}
                                        <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                                            <button type="submit" disabled={resetLoading}>
                                                {resetLoading ? "Checking..." : "Next"}
                                            </button>
                                            <button type="button" onClick={closePopUp}>Cancel</button>
                                        </div>
                                    </form>
                                )}

                                {resetStep === 2 && (
                                    <form onSubmit={handleForgotPassword}>
                                        <p><strong>Security Question:</strong></p>
                                        <p>{resetQuestion}</p>
                                        <input
                                            type="text"
                                            placeholder="Your answer"
                                            value={resetAnswer}
                                            onChange={(e) => setResetAnswer(e.target.value)}
                                            required
                                            style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
                                        />
                                        <input
                                            type="password"
                                            placeholder="New Password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            required
                                            style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
                                        />
                                        {resetError && <p style={{ color: "red", fontSize: "14px" }}>{resetError}</p>}
                                        <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                                            <button type="submit" disabled={resetLoading}>
                                                {resetLoading ? "Resetting..." : "Reset Password"}
                                            </button>
                                            <button type="button" onClick={closePopUp}>Cancel</button>
                                        </div>
                                    </form>
                                )}

                                {resetStep === 3 && (
                                    <div>
                                        <p style={{ color: "green", fontWeight: "bold" }}>Password reset successful!</p>
                                        <p>You can now sign in with your new password.</p>
                                        <button onClick={closePopUp}>Close</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {forceSetup && (
                        <div className="popup-overlay">
                            <div className="popup">
                                <h2>Complete Account Setup</h2>
                                <p style={{ fontSize: "14px", marginBottom: "15px" }}>
                                    Your account was reset by a coordinator. You must set a new password and security question to continue.
                                </p>
                                <form onSubmit={handleForceSetup}>
                                    <label>New Password</label>
                                    <input 
                                        type="password"
                                        placeholder="Min 6 characters"
                                        value={setupForm.newPassword}
                                        onChange={e => setSetupForm({...setupForm, newPassword: e.target.value})}
                                        required
                                        style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
                                    />
                                    <label>Confirm Password</label>
                                    <input 
                                        type="password"
                                        placeholder="Confirm Password"
                                        value={setupForm.confirmPassword}
                                        onChange={e => setSetupForm({...setupForm, confirmPassword: e.target.value})}
                                        required
                                        style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
                                    />
                                    
                                    <label>Security Question</label>
                                    <select 
                                        value={setupForm.question}
                                        onChange={e => setSetupForm({...setupForm, question: e.target.value})}
                                        style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
                                    >
                                        {securityQuestions.map(q => <option key={q} value={q}>{q}</option>)}
                                    </select>
                                    
                                    <label>Security Answer</label>
                                    <input 
                                        type="text"
                                        placeholder="Your answer"
                                        value={setupForm.answer}
                                        onChange={e => setSetupForm({...setupForm, answer: e.target.value})}
                                        required
                                        style={{ width: "100%", padding: "8px", marginBottom: "15px" }}
                                    />

                                    {setupError && <p style={{ color: "red", fontSize: "14px", marginBottom: "10px" }}>{setupError}</p>}
                                    
                                    <button 
                                        type="submit" 
                                        className="submit-button"
                                        disabled={setupLoading}
                                    >
                                        {setupLoading ? "Saving..." : "Save and Continue"}
                                    </button>
                                </form>
                            </div>
                        </div>
                    )}

                </main>
            </div>
        </div>
    );
}
