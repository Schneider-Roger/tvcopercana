import { useEffect, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useNavigate } from "react-router-dom";

export default function NovaTV() {
  const navigate = useNavigate();
  const [nome, setNome] = useState("");
  const [status, setStatus] = useState("offline");
  const [unidades, setUnidades] = useState([]);
  const [departamentos, setDepartamentos] = useState([]);
  const [unidadeId, setUnidadeId] = useState("");
  const [departamentoId, setDepartamentoId] = useState("");
  const [departamentoTexto, setDepartamentoTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
  async function carregarDados() {
    try {
      const token = localStorage.getItem("accessToken");

      if (!token) {
        alert("Sessão expirada. Faça login novamente.");
        window.location.href = "/login";
        return;
      }

      const [unidadesRes, departamentosRes] = await Promise.all([
        fetch("http://localhost:3001/api/unidades", {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch("http://localhost:3001/api/departamentos", {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      // 🔴 Tratamento de token inválido
      if (unidadesRes.status === 401 || departamentosRes.status === 401) {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");

        alert("Sessão expirada. Faça login novamente.");
        window.location.href = "/login";
        return;
      }

      const unidadesData = await unidadesRes.json();
      const departamentosData = await departamentosRes.json();

      // ✅ PADRÃO CORRETO
      setUnidades(unidadesData.data || []);
      setDepartamentos(departamentosData.data || []);

    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      alert("Erro ao carregar dados de unidades/departamentos");
    } finally {
      setCarregando(false);
    }
  }

  carregarDados();
}, []);

  const departamentosFiltrados = departamentos
    .filter((d) =>
      d.nome && departamentoTexto ? d.nome.toLowerCase().includes(departamentoTexto.toLowerCase()) : true
    )
    .slice(0, 5);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setSalvando(true);
      const token = localStorage.getItem("accessToken");
      const response = await fetch("http://localhost:3001/api/tvs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : undefined,
        },
        body: JSON.stringify({
          nome,
          status,
          unidade_id: unidadeId || null,
          departamento_id: departamentoId || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
  throw new Error(data.error || data.message || "Erro ao criar TV");
}
      alert("TV criada com sucesso!");
      navigate("/tvs");
    } catch (error) {
      console.error("Erro ao criar TV:", error);
      alert(error.message || "Erro ao criar TV");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <DashboardLayout>
        <h1>Nova TV</h1>
        <p>Carregando dados...</p>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <h1>Nova TV</h1>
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
          <label>Unidade</label>
          <br />
          <select
            value={unidadeId}
            onChange={(e) => setUnidadeId(e.target.value)}
            style={{ width: "100%", padding: "10px" }}
          >
            <option value="">Selecione uma unidade</option>
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
        </div>

        <div style={{ position: "relative" }}>
          <label>Departamento</label>
          <br />
          <input
            type="text"
            placeholder="Digite o departamento"
            value={departamentoTexto}
            onChange={(e) => {
              setDepartamentoTexto(e.target.value);
              setDepartamentoId("");
            }}
            style={{ width: "100%", padding: "10px" }}
          />

          {departamentoTexto &&
            departamentoId === "" &&
            departamentosFiltrados.length > 0 && (
              <div
                style={{
                  border: "1px solid #d1d5db",
                  borderTop: "none",
                  background: "#fff",
                  maxHeight: "180px",
                  overflowY: "auto",
                }}
              >
                {departamentosFiltrados.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => {
                      setDepartamentoId(String(d.id));
                      setDepartamentoTexto(d.nome);
                    }}
                    style={{
                      padding: "8px 10px",
                      cursor: "pointer",
                      borderBottom: "1px solid #f1f5f9",
                    }}
                  >
                    {d.nome}
                  </div>
                ))}
              </div>
            )}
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