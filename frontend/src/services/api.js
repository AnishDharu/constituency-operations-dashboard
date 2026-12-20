const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export async function apiRequest(
  path,
  { method = "GET", body, token, signal, auth = true } = {}
) {
  if (!API_BASE_URL) {
    throw new Error(
      "VITE_API_URL is not configured. Copy frontend/.env.example to frontend/.env."
    );
  }

  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && auth && unauthorizedHandler) {
      unauthorizedHandler();
    }

    const message =
      data?.errors?.join(" ") ||
      data?.detail ||
      `Request failed with status ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}
