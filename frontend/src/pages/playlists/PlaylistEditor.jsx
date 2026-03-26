import { useEffect, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";

export default function PlaylistEditor() {
  const [midias, setMidias] = useState([]);
  const [playlist, setPlaylist] = useState([]);

  useEffect(() => {
    carregarMidias();
  }, []);

  async function carregarMidias() {
    try {
      const res = await fetch("http://localhost:3001/api/midias");
      const data = await res.json();
      setMidias(data);
    } catch (error) {
      console.error("Erro ao carregar mídias:", error);
      alert("Erro ao carregar mídias");
    }
  }

  function adicionarNaPlaylist(midia) {
    setPlaylist((prev) => [...prev, midia]);
  }

  function removerDaPlaylist(index) {
    const nova = [...playlist];
    nova.splice(index, 1);
    setPlaylist(nova);
  }

  async function salvarPlaylist() {
    if (playlist.length === 0) {
      alert("Adicione mídias na playlist");
      return;
    }

    try {
      const response = await fetch("http://localhost:3001/api/tvs/1/playlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          itens: playlist,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao salvar playlist");
      }

      if (data.success) {
        alert("Playlist salva com sucesso!");
      }
    } catch (error) {
      console.error("Erro ao salvar playlist:", error);
      alert("Erro ao salvar playlist");
    }
  }

  return (
    <DashboardLayout>
      <div style={{ padding: "20px" }}>
        <h1>Editor de Playlist</h1>

        <button
          onClick={salvarPlaylist}
          style={{
            marginTop: "10px",
            marginBottom: "20px",
            padding: "10px 20px",
            border: "none",
            borderRadius: "8px",
            background: "#2563eb",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          Salvar Playlist
        </button>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "20px",
            marginTop: "20px",
          }}
        >
          <div
            style={{
              background: "#f5f5f5",
              borderRadius: "12px",
              padding: "20px",
              minHeight: "500px",
            }}
          >
            <h2>Biblioteca de Mídias</h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: "15px",
                marginTop: "20px",
              }}
            >
              {midias.map((midia) => (
                <div
                  key={midia.id}
                  style={{
                    background: "white",
                    borderRadius: "8px",
                    padding: "10px",
                    boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
                  }}
                >
                  {midia.tipo === "imagem" ? (
                    <img
                      src={`http://localhost:3001${midia.arquivo}`}
                      alt={midia.nome}
                      style={{
                        width: "100%",
                        height: "120px",
                        objectFit: "cover",
                        borderRadius: "6px",
                      }}
                    />
                  ) : (
                    <video
                      src={`http://localhost:3001${midia.arquivo}`}
                      style={{
                        width: "100%",
                        height: "120px",
                        objectFit: "cover",
                        borderRadius: "6px",
                      }}
                    />
                  )}

                  <p style={{ margin: "10px 0 5px" }}>
                    <strong>{midia.nome}</strong>
                  </p>

                  <p style={{ margin: "0 0 10px", fontSize: "14px", color: "#555" }}>
                    {midia.tipo} • {midia.duracao || "-"}s
                  </p>

                  <button
                    onClick={() => adicionarNaPlaylist(midia)}
                    style={{
                      padding: "8px 12px",
                      border: "none",
                      borderRadius: "6px",
                      background: "#16a34a",
                      color: "#fff",
                      cursor: "pointer",
                    }}
                  >
                    Adicionar
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: "#f5f5f5",
              borderRadius: "12px",
              padding: "20px",
              minHeight: "500px",
            }}
          >
            <h2>Playlist da TV</h2>

            {playlist.length === 0 && (
              <p style={{ color: "#666" }}>Nenhuma mídia adicionada ainda.</p>
            )}

            {playlist.map((item, index) => (
              <div
                key={`${item.id}-${index}`}
                style={{
                  background: "white",
                  padding: "10px",
                  borderRadius: "8px",
                  marginBottom: "10px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.08)",
                }}
              >
                <div>
                  <strong>
                    {index + 1}. {item.nome}
                  </strong>
                  <div style={{ fontSize: "14px", color: "#555" }}>
                    {item.tipo} • {item.duracao || "-"}s
                  </div>
                </div>

                <button
                  onClick={() => removerDaPlaylist(index)}
                  style={{
                    padding: "8px 12px",
                    border: "none",
                    borderRadius: "6px",
                    background: "#dc2626",
                    color: "#fff",
                    cursor: "pointer",
                  }}
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}