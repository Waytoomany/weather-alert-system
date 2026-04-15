export async function apiFetch(endpoint, options = {}) {
  // Ensure the endpoint starts with /api
  const url = endpoint.startsWith("/api") ? endpoint : (endpoint.startsWith("/") ? `/api${endpoint}` : `/api/${endpoint}`);
  
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  return response;
}
