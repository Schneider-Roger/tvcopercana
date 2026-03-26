import { Link, useNavigate } from "react-router-dom";
const API_BASE_URL = "http://localhost:3001/api";

export default function DashboardLayout({ children }) {
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      const token = localStorage.getItem("accessToken");

      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      console.error("Erro ao fazer logout:", error);
    } finally {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
      navigate("/login", { replace: true });
    }
  }

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <div
        style={{
          width: "220px",
          background: "#1e293b",
          color: "white",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <h2>TV Sistema</h2>

          <nav style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Link to="/dashboard" style={{ color: "white", textDecoration: "none" }}>
              Dashboard
            </Link>
            <Link to="/tvs" style={{ color: "white", textDecoration: "none" }}>
              TVs
            </Link>
            <Link to="/midias" style={{ color: "white", textDecoration: "none" }}>
              Mídias
            </Link>
            <Link
              to="/templates/editor"
              style={{ color: "white", textDecoration: "none" }}
            >
              Templates
            </Link>
          </nav>
        </div>

        <button
          onClick={handleLogout}
          style={{
            marginTop: "24px",
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.2)",
            background: "transparent",
            color: "white",
            cursor: "pointer",
          }}
        >
          Sair
        </button>
      </div>

      <div style={{ flex: 1, padding: "30px" }}>{children}</div>
    </div>
  );
}