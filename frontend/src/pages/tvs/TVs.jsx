import { useEffect, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { Link } from "react-router-dom";
import { fetchWithAuth } from "../../services/api";

export default function TVs() {
  const [tvs, setTvs] = useState([]);

  function calcularStatus(tv) {
    if (!tv.ultimo_heartbeat) {
      return "offline";
    }

    const agora = new Date();
    const ultimo = new Date(tv.ultimo_heartbeat);
    const diff = (agora - ultimo) / 1000;

    if (diff < 60) return "online";
    if (diff < 180) return "alerta";
    return "offline";
  }

  async function carregarTvs() {
    try {
      const token = localStorage.getItem("accessToken");
      const res = await fetchWithAuth("/tvs", {
        headers: {
          Authorization: token ? `Bearer ${token}` : undefined,
        },
      });
      const result = await res.json();
      if (result.success && Array.isArray(result.data)) {
        setTvs(result.data);
      } else {
        setTvs([]);
        if (result.error) {
          if (res.status === 401) {
            alert("Sessão expirada. Faça login novamente.");
            localStorage.removeItem("accessToken");
            window.location.href = "/login";
          } else {
            console.error("Erro ao carregar TVs:", result.error);
          }
        }
      }
    } catch (error) {
      console.error("Erro ao carregar TVs:", error);
    }
  }

  async function reiniciarTv(id) {
    try {
      const token = localStorage.getItem("accessToken");
      const res = await fetchWithAuth(`/tvs/comando/${id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : undefined,
        },
        body: JSON.stringify({
          comando: "reload",
        }),
      });

      const data = await res.json();

      if (data.success) {
        alert("Comando enviado para a TV!");
      }
    } catch (error) {
      console.error("Erro ao enviar comando:", error);
      alert("Erro ao enviar comando para a TV");
    }
  }

  async function deletarTv(id) {
    const confirmar = window.confirm("Deseja realmente deletar esta TV?");
    if (!confirmar) return;
    try {
      const token = localStorage.getItem("accessToken");
      fetchWithAuth(`/tvs/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: token ? `Bearer ${token}` : undefined,
        },
      });
      const data = await res.json();
      if (data.success) {
        alert("TV removida com sucesso!");
        carregarTvs();
      }
    } catch (error) {
      console.error("Erro ao deletar TV:", error);
      alert("Erro ao deletar TV");
    }
  }

  useEffect(() => {
    carregarTvs();

    const interval = setInterval(() => {
      carregarTvs();
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  function corStatus(status) {
    if (status === "online") return "#16a34a";
    if (status === "alerta") return "#f59e0b";
    return "#dc2626";
  }

  function textoStatus(status) {
    if (status === "online") return "Online";
    if (status === "alerta") return "Sem sinal recente";
    return "Offline";
  }

  return (
    <DashboardLayout>
      <div style={{ padding: "10px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>Painel de TVs</h1>
            <p style={{ margin: "8px 0 0", color: "#555" }}>
              Monitoramento visual das TVs corporativas
            </p>
          </div>
          <Link to="/tvs/nova">
            <button>+ Nova TV</button>
          </Link>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: "20px",
          }}
        >
          {Array.isArray(tvs) && tvs.length > 0 ? (
            tvs.map((tv) => {
              const status = calcularStatus(tv);
              return (
                <div
                  key={tv.id}
                  style={{
                    background: "white",
                    borderRadius: "16px",
                    padding: "18px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                    border: "1px solid #e5e7eb",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "start",
                      marginBottom: "14px",
                    }}
                  >
                    <div>
                      <h3 style={{ margin: 0 }}>{tv.nome}</h3>
                      <p style={{ margin: "6px 0 0", color: "#666" }}>
                        {tv.local || "-"}
                      </p>
                    </div>
                    <span
                      style={{
                        background: corStatus(status),
                        color: "white",
                        padding: "6px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                      }}
                    >
                      {textoStatus(status)}
                    </span>
                  </div>
                  <div style={{ fontSize: "14px", color: "#444", marginBottom: "16px" }}>
                    <p style={{ margin: "0 0 8px" }}>
                      <strong>ID:</strong> {tv.id}
                    </p>
                    <p style={{ margin: 0 }}>
                      <strong>Último heartbeat:</strong>{" "}
                      {tv.ultimo_heartbeat
                        ? new Date(tv.ultimo_heartbeat).toLocaleString("pt-BR")
                        : "-"}
                    </p>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <Link to={`/tvs/editar/${tv.id}`}>
                      <button>Editar</button>
                    </Link>
                    <button onClick={() => reiniciarTv(tv.id)}>Reiniciar</button>
                         {tv.token_unico ? (
                          <a href={`/player/${tv.token_unico}`} target="_blank" rel="noreferrer">
                            <button>Abrir Player</button>
                          </a>
                            ) : (
                          <button disabled title="TV sem token gerado">
                            Sem token
                          </button>
                        )}
                    <button
                      onClick={() => deletarTv(tv.id)}
                      style={{
                        background: "#dc2626",
                        color: "white",
                      }}
                    >
                      Deletar
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div>Nenhuma TV encontrada.</div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}