import { useEffect, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useNavigate, useParams } from "react-router-dom";

export default function EditarTV() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [nome, setNome] = useState("");
  const [local, setLocal] = useState("");
  const [status, setStatus] = useState("offline");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    async function carregarTv() {
      try {
        const token = localStorage.getItem("accessToken");

        if (!token) {
          alert("Sessão expirada. Faça login novamente.");
          navigate("/login");
          return;
        }

        const response = await fetch(`http://localhost:3001/api/tvs/${id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (response.status === 401) {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          localStorage.removeItem("user");
          alert("Sessão expirada. Faça login novamente.");
          navigate("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(data.error || "Erro ao buscar TV");
        }

        setNome(data.nome || "");
        setLocal(data.local || "");
        setStatus(data.status || "offline");
      } catch (error) {
        console.error("Erro ao carregar TV:", error);
        alert("Erro ao carregar dados da TV");
      } finally {
        setCarregando(false);
      }
    }

    carregarTv();
  }, [id, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSalvando(true);

      const token = localStorage.getItem("accessToken");

      if (!token) {
        alert("Sessão expirada. Faça login novamente.");
        navigate("/login");
        return;
      }

      const response = await fetch(`http://localhost:3001/api/tvs/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nome,
          local,
          status,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        alert("Sessão expirada. Faça login novamente.");
        navigate("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || "Erro ao atualizar TV");
      }

      alert("TV atualizada com sucesso!");
      navigate("/tvs");
    } catch (error) {
      console.error("Erro ao atualizar TV:", error);
      alert("Erro ao atualizar TV");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <DashboardLayout>
        <h1>Editar TV</h1>
        <p>Carregando dados...</p>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <h1>Editar TV</h1>

      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "15px",
          maxWidth: "500px",
        }}
      >
        <div>
          <label>Nome</label>
          <br />
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            style={{ width: "100%", padding: "10px" }}
          />
        </div>

        <div>
          <label>Local</label>
          <br />
          <input
            type="text"
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            style={{ width: "100%", padding: "10px" }}
          />
        </div>

        <div>
          <label>Status</label>
          <br />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            style={{ width: "100%", padding: "10px" }}
          >
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="inativo">Inativo</option>
          </select>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button type="submit" disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar Alterações"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/tvs")}
            style={{
              background: "#6b7280",
              color: "white",
            }}
          >
            Cancelar
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}