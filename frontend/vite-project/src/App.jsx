import "./App.css";
import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import CoordinatorPage from "./pages/CoordinatorPage";
import DriverPage from "./pages/DriverPage";

function LoginStatusRouting({loggedIn, children}){
    if(!loggedIn) return <Navigate to="/" replace />;
    return children;
    }

export default function App()
{ const [loggedIn, setLoggedIn] = useState(() => {
        return localStorage.getItem("loggedIn") === "true";
    });

    const logout = () => {
        localStorage.removeItem("loggedIn");
        localStorage.removeItem("demoSession");
        setLoggedIn(false);
        };

  return (
          <BrowserRouter>
              <Routes>
                  <Route path="/" element={<Login setLoggedIn={setLoggedIn}/>} />

                  {/* must match your login redirect */}
                  <Route
                    path="/driver"
                    element={<LoginStatusRouting loggedIn={loggedIn}>
                        <DriverPage logout={logout} />
                    </LoginStatusRouting>} />
                  <Route
                    path="/coordinator"
                    element={<LoginStatusRouting loggedIn={loggedIn}>
                        <CoordinatorPage logout={logout} />
                    </LoginStatusRouting>} />

                  {/* optional fallback for testing stages*/}
                  <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
          </BrowserRouter>
      );
  }