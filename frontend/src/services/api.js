const API_BASE = "http://localhost:3001/api";

export async function fetchWithAuth(endpoint, options = {}) {
  let accessToken = localStorage.getItem("accessToken");

  let response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });

  // se token expirou
  if (response.status === 401) {
    const refreshToken = localStorage.getItem("refreshToken");

    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken }),
    });

    if (!refreshRes.ok) {
      // sessão morreu
      localStorage.clear();
      window.location.href = "/login";
      return;
    }

    const refreshData = await refreshRes.json();

    const newAccessToken = refreshData.data.accessToken;
    const newRefreshToken = refreshData.data.refreshToken;

    localStorage.setItem("accessToken", newAccessToken);
    localStorage.setItem("refreshToken", newRefreshToken);

    // refaz requisição original
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${newAccessToken}`,
      },
    });
  }

  return response;
}