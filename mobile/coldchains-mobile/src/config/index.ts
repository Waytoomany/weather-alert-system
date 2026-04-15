import { Platform } from "react-native";
import Constants from "expo-constants";

function getDevHostIp(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as any).manifest?.hostUri ??
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ??
    (Constants as any).expoGoConfig?.debuggerHost;

  if (!hostUri) return null;

  return String(hostUri).split(":")[0];
}

function getBaseUrl(): string {
  const explicitUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL ??
    Constants.expoConfig?.extra?.apiBaseUrl ??
    (Constants as any).manifest?.extra?.apiBaseUrl ??
    (Constants as any).manifest2?.extra?.expoClient?.extra?.apiBaseUrl;

  if (explicitUrl && String(explicitUrl).trim().length > 0) {
    const trimmedUrl = String(explicitUrl).trim().replace(/\/$/, "");
    
    // If we're in dev and it's explicitly set to localhost or an IP, use it.
    // Otherwise, if it's a production URL like Render, use it even in dev unless overridden.
    if (__DEV__) {
      console.log(`[Config] Development mode detected. Base URL: ${trimmedUrl}`);
    }
    return trimmedUrl;
  }

  if (__DEV__) {
    // Hardcoded fallback for development - UPDATE THIS WITH YOUR LOCAL IP
    const hardcodedDevIp = "10.200.18.13";

    const ip = getDevHostIp();
    if (ip) {
      console.log(`[Config] Detected Dev Host IP: ${ip}`);
      console.log(`[Config] Using hardcoded IP instead: ${hardcodedDevIp}`);
      return `http://${hardcodedDevIp}:8080`;
    }

    if (Platform.OS === "android") {
      return "http://10.0.2.2:8080";
    }

    // Fallback to hardcoded IP
    console.log(`[Config] Using fallback IP: ${hardcodedDevIp}`);
    return `http://${hardcodedDevIp}:8080`;
  }

  throw new Error(
    "API base URL is not configured. Set EXPO_PUBLIC_API_BASE_URL or expo.extra.apiBaseUrl."
  );
}

export const THEME = {
  colors: {
    primary: '#3498db',
    secondary: '#2c3e50',
    accent: '#e67e22',
    background: '#f5f5f5',
    surface: '#ffffff',
    text: '#2c3e50',
    textSecondary: '#7f8c8d',
    border: '#dddddd',
    success: '#27ae60',
    danger: '#e74c3c',
    warning: '#f1c40f',
    critical: '#c0392b',
    card: '#ffffff',
  },
  dark: {
    primary: '#3498db',
    secondary: '#ecf0f1',
    accent: '#e67e22',
    background: '#121212',
    surface: '#1e1e1e',
    text: '#f5f5f5',
    textSecondary: '#bdc3c7',
    border: '#333333',
    success: '#2ecc71',
    danger: '#e74c3c',
    warning: '#f1c40f',
    critical: '#e74c3c',
    card: '#1e1e1e',
  },
  spacing: {
    xs: 5,
    sm: 10,
    md: 15,
    lg: 20,
    xl: 30,
  },
  radius: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 20,
  }
};

export const API_BASE_URL = getBaseUrl();

export const API_TIMEOUT_MS = 30000;

export function buildApiUrl(path: string): string {
  const cleanBase = API_BASE_URL.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export const APP_CONFIG = {
  gpsUpdateIntervalMs: 60000,
  gpsDistanceIntervalMeters: 150,
  refreshIntervalCurrentWeatherMs: 60000,
  refreshIntervalRouteWeatherMs: 300000,
};

export const getRiskLevel = (
  tempF: number
): "low" | "medium" | "high" | "extreme" => {
  if (tempF >= 90) return "extreme";
  if (tempF >= 80) return "high";
  if (tempF >= 70) return "medium";
  return "low";
};

export const getRiskColor = (risk: string): string => {
  switch (risk) {
    case "extreme":
      return "#c0392b";
    case "high":
      return "#e67e22";
    case "medium":
      return "#f1c40f";
    case "low":
      return "#27ae60";
    default:
      return "#7f8c8d";
  }
};