import { useEffect, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { fetchWithAuth } from "../../services/api";

export default function Midias() {
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState("imagem");
  const [duracao, setDuracao] = useState(8);
  const [arquivo, setArquivo] = useState(null);
  const [midias, setMidias] = useState([]);
  const [enviando, setEnviando] = useState(false);

  async function carregarMidias() {
  try {
    const response = await fetchWithAuth("/midias");

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Erro ao carregar mídias");
    }

    setMidias(data.data);
  } catch (error) {
    console.error("Erro ao carregar mídias:", error);
  }
}

  useEffect(() => {
    carregarMidias();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!arquivo) {
      alert("Selecione um arquivo.");
      return;
    }

    try {
      setEnviando(true);

      const formData = new FormData();
      formData.append("nome", nome);
      formData.append("tipo", tipo);
      formData.append("duracao", duracao);
      formData.append("arquivo", arquivo);

      const response = await fetchWithAuth("/midias/upload", {
  method: "POST",
  body: formData,
});

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao enviar mídia");
      }

      alert("Mídia enviada com sucesso!");

      setNome("");
      setTipo("imagem");
      setDuracao(8);
      setArquivo(null);

      const inputFile = document.getElementById("arquivo");
      if (inputFile) inputFile.value = "";

      carregarMidias();
    } catch (error) {
      console.error("Erro no upload:", error);
      alert("Erro ao enviar mídia");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "900px" }}>
        <h1>Gerenciamento de Mídias</h1>

        <form
          onSubmit={handleSubmit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "15px",
            maxWidth: "500px",
            marginBottom: "40px",
          }}
        >
          <div>
            <label>Nome da mídia</label>
            <br />
            <input
              type="text"
              placeholder="Digite o nome da mídia"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              style={{ width: "100%", padding: "10px" }}
            />
          </div>

          <div>
            <label>Tipo</label>
            <br />
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              style={{ width: "100%", padding: "10px" }}
            >
              <option value="imagem">Imagem</option>
              <option value="video">Vídeo</option>
            </select>
          </div>

          <div>
            <label>Duração (segundos)</label>
            <br />
            <input
              type="number"
              min="1"
              value={duracao}
              onChange={(e) => setDuracao(e.target.value)}
              style={{ width: "100%", padding: "10px" }}
            />
          </div>

          <div>
            <label>Arquivo</label>
            <br />
            <input
              id="arquivo"
              type="file"
              onChange={(e) => setArquivo(e.target.files[0])}
              style={{ width: "100%", padding: "10px" }}
            />
          </div>

          <button type="submit" disabled={enviando}>
            {enviando ? "Enviando..." : "Enviar mídia"}
          </button>
        </form>

        <h2>Lista de mídias</h2>

        <table border="1" cellPadding="10" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome</th>
              <th>Tipo</th>
              <th>Duração</th>
              <th>Arquivo</th>
              <th>Preview</th>
            </tr>
          </thead>
          <tbody>
            {midias.map((midia) => (
              <tr key={midia.id}>
                <td>{midia.id}</td>
                <td>{midia.nome}</td>
                <td>{midia.tipo}</td>
                <td>{midia.duracao || "-"}</td>
                <td>{midia.arquivo}</td>
                <td>
                  {midia.tipo === "imagem" ? (
                    <img
                      src={`http://localhost:3001${midia.arquivo}`}
                      alt={midia.nome}
                      style={{ width: "120px", height: "80px", objectFit: "cover" }}
                    />
                  ) : (
                    <video
                      src={`http://localhost:3001${midia.arquivo}`}
                      style={{ width: "120px", height: "80px", objectFit: "cover" }}
                      controls
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}