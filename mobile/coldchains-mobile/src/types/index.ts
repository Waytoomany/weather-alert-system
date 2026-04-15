export interface WeatherData {
  temperatureF: number;
  condition: string;
  wind?: string | number;
  uvIndex?: number | string;
  heatAdvisory?: string;
  alerts?: string[];
  lastUpdatedUtc: string;
  source: string;
}

export interface Route {
  id: number;
  origin: string;
  destination: string;
  status: string;
  currentTemp?: number;
  lat?: number;
  lng?: number;
}

export interface RouteMapData {
  ok?: boolean;
  routeId: number;
  versionId: number;
  stops: RouteStop[];
  geometry: RoutePoint[];
}

export interface RouteStop {
  order: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface RoutePoint {
  order: number;
  lat: number;
  lng: number;
}

export interface RouteWeatherPoint {
  order: number;
  lat: number;
  lng: number;
  tempF: number;
  precipMm: number;
  weatherCode: number;
  riskLevel: string;
  observedAt: string;
  refreshedAt?: string;
  conditionSummary?: string;
  windSpeed?: number;
  uvSummary?: string;
}
