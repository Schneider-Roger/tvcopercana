import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { Link } from "react-router-dom";
import { fetchWithAuth } from "../../services/api";

export default function Dashboard() {
  const [tvs, setTvs] = useState([]);
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [busca, setBusca] = useState("");
  const [contador, setContador] = useState(10);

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
    const res = await fetchWithAuth("/tvs");

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Erro ao carregar TVs");
    }

    setTvs(Array.isArray(data.data) ? data.data : []);
    setContador(10);
  } catch (error) {
    console.error("Erro ao carregar TVs:", error);
    setTvs([]);
  }
}


 useEffect(() => {
  carregarTvs();

  const intervalDados = setInterval(() => {
    carregarTvs();
  }, 10000);

  const intervalContador = setInterval(() => {
    setContador((prev) => (prev > 0 ? prev - 1 : 0));
  }, 1000);

  return () => {
    clearInterval(intervalDados);
    clearInterval(intervalContador);
  };
}, []);

  const resumo = useMemo(() => {
    let online = 0;
    let alerta = 0;
    let offline = 0;

    tvs.forEach((tv) => {
      const status = calcularStatus(tv);

      if (status === "online") online++;
      else if (status === "alerta") alerta++;
      else offline++;
    });

    return {
      total: tvs.length,
      online,
      alerta,
      offline,
    };
  }, [tvs]);

  const tvsFiltradas = useMemo(() => {
    return tvs.filter((tv) => {
      const status = calcularStatus(tv);

      const matchStatus =
        filtroStatus === "todos" ? true : status === filtroStatus;

      const termo = busca.toLowerCase().trim();

      const matchBusca =
        termo === ""
          ? true
          : (tv.nome || "").toLowerCase().includes(termo) ||
            (tv.local || "").toLowerCase().includes(termo);

      return matchStatus && matchBusca;
    });
  }, [tvs, filtroStatus, busca]);

  function corStatus(status) {
    if (status === "online") return "#16a34a";
    if (status === "alerta") return "#f59e0b";
    return "#dc2626";
  }

  function textoStatus(status) {
    if (status === "online") return "Online";
    if (status === "alerta") return "Alerta";
    return "Offline";
  }

  return (
    <DashboardLayout>
      <div style={{ padding: "10px" }}>
        <div
          style={{
            marginBottom: "24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "start",
            gap: "20px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>NOC das TVs</h1>
            <p style={{ margin: "8px 0 0", color: "#555" }}>
              Monitoramento central das TVs corporativas
            </p>
          </div>

          <div
            style={{
              background: "white",
              border: "1px solid #e5e7eb",
              borderRadius: "12px",
              padding: "12px 16px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              minWidth: "220px",
            }}
          >
            <p style={{ margin: 0, color: "#666", fontSize: "14px" }}>
              Próxima atualização
            </p>
            <h2 style={{ margin: "6px 0 0" }}>{contador}s</h2>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
            marginBottom: "28px",
          }}
        >
          <div style={cardResumoStyle}>
            <p style={labelResumoStyle}>Total de TVs</p>
            <h2 style={valorResumoStyle}>{resumo.total}</h2>
          </div>

          <div style={cardResumoStyle}>
            <p style={labelResumoStyle}>Online</p>
            <h2 style={{ ...valorResumoStyle, color: "#16a34a" }}>{resumo.online}</h2>
          </div>

          <div style={cardResumoStyle}>
            <p style={labelResumoStyle}>Em alerta</p>
            <h2 style={{ ...valorResumoStyle, color: "#f59e0b" }}>{resumo.alerta}</h2>
          </div>

          <div style={cardResumoStyle}>
            <p style={labelResumoStyle}>Offline</p>
            <h2 style={{ ...valorResumoStyle, color: "#dc2626" }}>{resumo.offline}</h2>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "20px",
            alignItems: "center",
          }}
        >
          <input
            type="text"
            placeholder="Buscar por nome ou local"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            style={{
              padding: "10px",
              minWidth: "260px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
            }}
          />

          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            style={{
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
            }}
          >
            <option value="todos">Todos os status</option>
            <option value="online">Somente online</option>
            <option value="alerta">Somente alerta</option>
            <option value="offline">Somente offline</option>
          </select>
        </div>

        <div style={{ marginBottom: "14px" }}>
          <h2 style={{ margin: 0 }}>Status das TVs</h2>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: "20px",
          }}
        >
          {tvsFiltradas.map((tv) => {
            const status = calcularStatus(tv);

            return (
              <div key={tv.id} style={cardTvStyle}>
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

                  {tv.token_unico ? (
  <a href={`/player/${tv.token_unico}`} target="_blank" rel="noreferrer">
    <button>Abrir Player</button>
  </a>
) : (
  <button disabled title="TV sem token gerado">
    Sem token
  </button>
)}
                 
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}

const cardResumoStyle = {
  background: "white",
  borderRadius: "16px",
  padding: "20px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  border: "1px solid #e5e7eb",
};

const labelResumoStyle = {
  margin: 0,
  color: "#666",
};

const valorResumoStyle = {
  margin: "10px 0 0",
};

const cardTvStyle = {
  background: "white",
  borderRadius: "16px",
  padding: "18px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  border: "1px solid #e5e7eb",
};