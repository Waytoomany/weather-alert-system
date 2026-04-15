import axios from "axios";
import { API_BASE_URL, API_TIMEOUT_MS } from "../config";
import { authService } from "./authService";

const api = axios.create({
  baseURL: String(API_BASE_URL || "").replace(/\/$/, ""),
  timeout: API_TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// Automatically prepend /api to relative paths if missing and add auth token
api.interceptors.request.use(async (config) => {
  const token = await authService.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const url = config.url || "";

  if (/^https?:\/\//i.test(url)) {
    return config;
  }

  if (!url.startsWith("/api")) {
    config.url = url.startsWith("/") ? `/api${url}` : `/api/${url}`;
  }

  return config;
});

export default api;
