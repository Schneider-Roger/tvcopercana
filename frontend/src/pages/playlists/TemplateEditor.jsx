import { useEffect, useMemo, useRef, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { Rnd } from "react-rnd";
import { fetchWithAuth } from "../../services/api";

const API = "http://localhost:3001/api";
const API_ORIGIN = "http://localhost:3001";

function montarUrlMidia(arquivo) {
  if (!arquivo) return "";
  if (arquivo.startsWith("http://") || arquivo.startsWith("https://")) return arquivo;
  return `${API_ORIGIN}${arquivo}`;
}

export default function TemplateEditor() {
  const [templates, setTemplates] = useState([]);
  const [templateIdSelecionado, setTemplateIdSelecionado] = useState("");
  const [templateAtual, setTemplateAtual] = useState(null);
  const [regras, setRegras] = useState([]);
  const [loadingRegras, setLoadingRegras] = useState(false);
  const [midias, setMidias] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [loadingMidias, setLoadingMidias] = useState(true);
  const [salvandoNovoTemplate, setSalvandoNovoTemplate] = useState(false);
  const [salvandoItem, setSalvandoItem] = useState(false);
  const [itensCanvas, setItensCanvas] = useState([]);

  const [tipoDestinoNovo, setTipoDestinoNovo] = useState("global");
  const [destinoIdNovo, setDestinoIdNovo] = useState("");
  const [tempoExibicaoNovo, setTempoExibicaoNovo] = useState(30);
  const [salvandoRegra, setSalvandoRegra] = useState(false);

  const [tvs, setTvs] = useState([]);
  const [departamentos, setDepartamentos] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [modoNovo, setModoNovo] = useState("incluir");
  const [exclusoes, setExclusoes] = useState([]);

  const [novoTemplate, setNovoTemplate] = useState({
    nome: "",
    descricao: "",
    tipo: "template",
  });

  const templateIdAnteriorRef = useRef(null);
  const saveLayoutDebounceRef = useRef(null);
  const templateAtualRef = useRef(null);

  const CANVAS_W = 1920;
  const CANVAS_H = 1080;

  const canvasContainerRef = useRef(null);
  const [canvasScale, setCanvasScale] = useState(1);

  function getToken() {
    return localStorage.getItem("accessToken");
  }

  function getAuthHeaders(isJson = true) {
    const token = getToken();
    return {
      ...(isJson ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  useEffect(() => {
    function atualizarEscala() {
      if (canvasContainerRef.current) {
        const largura = canvasContainerRef.current.offsetWidth;
        setCanvasScale(largura / CANVAS_W);
      }
    }

    const timer = setTimeout(atualizarEscala, 50);
    window.addEventListener("resize", atualizarEscala);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", atualizarEscala);
    };
  }, [templateAtual]);

  useEffect(() => {
    templateAtualRef.current = templateAtual;
  }, [templateAtual]);

  useEffect(() => {
    if (!templateAtual) {
      setItensCanvas([]);
      templateIdAnteriorRef.current = null;
      return;
    }

    if (!templateAtual.itens) return;

    const trocouTemplate = templateIdAnteriorRef.current !== templateAtual.id;
    templateIdAnteriorRef.current = templateAtual.id;

    setItensCanvas((prevCanvas) => {
      return templateAtual.itens.map((item) => {
        if (trocouTemplate) {
          return {
            ...item,
            x: item.x ?? 20,
            y: item.y ?? 20,
            width: item.width ?? 480,
            height: item.height ?? 270,
          };
        }

        const existente = prevCanvas.find((c) => c.id === item.id);

        if (existente) {
          return {
            ...item,
            x: existente.x,
            y: existente.y,
            width: existente.width,
            height: existente.height,
          };
        }

        return {
          ...item,
          x: item.x ?? 40,
          y: item.y ?? 40,
          width: item.width ?? 480,
          height: item.height ?? 270,
        };
      });
    });
  }, [templateAtual]);

  useEffect(() => {
    carregarTemplates();
    carregarMidias();
  }, []);

  useEffect(() => {
    carregarDestinos();
  }, []);

  useEffect(() => {
    if (!templateIdSelecionado) {
      setTemplateAtual(null);
      setRegras([]);
      return;
    }

    const mesmoTemplate =
      templateAtual && String(templateAtual.id) === String(templateIdSelecionado);

    carregarTemplatePorId(templateIdSelecionado, mesmoTemplate);
    carregarRegras(templateIdSelecionado);
  }, [templateIdSelecionado]);

  async function carregarTemplates() {
    try {
      setLoadingTemplates(true);

      const res = await fetch(`${API}/templates`, {
        headers: getAuthHeaders(false),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.erro || data.message || "Erro ao carregar templates");
      }

      setTemplates(
        Array.isArray(data.data) ? data.data : Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error("Erro ao carregar templates:", error);
      alert("Erro ao carregar templates");
    } finally {
      setLoadingTemplates(false);
    }
  }

  async function carregarRegras(templateId) {
    if (!templateId) {
      setRegras([]);
      return;
    }

    try {
      setLoadingRegras(true);

      const res = await fetchWithAuth(`/programacao/template/${templateId}`, {
        headers: getAuthHeaders(false),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao carregar regras");
      }

      setRegras(Array.isArray(data.data) ? data.data : []);
    } catch (error) {
      console.error("Erro ao carregar regras:", error);
      setRegras([]);
    } finally {
      setLoadingRegras(false);
    }
  }

  async function excluirRegra(regraId) {
    const confirmar = window.confirm("Deseja excluir esta regra?");
    if (!confirmar) return;

    try {
      const res = await fetch(`${API}/programacao/${regraId}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao excluir regra");
      }

      await carregarRegras(templateAtual.id);
      alert("Regra excluída com sucesso");
    } catch (error) {
      console.error("Erro ao excluir regra:", error);
      alert(error.message || "Erro ao excluir regra");
    }
  }

  function adicionarExclusao() {
    setExclusoes((prev) => [...prev, { tipo: "unidade", destino_id: "" }]);
  }

  function removerExclusao(index) {
    setExclusoes((prev) => prev.filter((_, i) => i !== index));
  }

  function atualizarExclusao(index, campo, valor) {
    setExclusoes((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [campo]: valor } : item))
    );
  }

  async function vincularDestino() {
    if (!templateAtual?.id) {
      alert("Selecione um template");
      return;
    }

    if (tipoDestinoNovo !== "global" && !String(destinoIdNovo).trim()) {
      alert("Informe o ID do destino");
      return;
    }

    if (!tempoExibicaoNovo || Number(tempoExibicaoNovo) <= 0) {
      alert("Informe um tempo de exibição válido");
      return;
    }

    try {
      setSalvandoRegra(true);

      const res = await fetch(`${API}/programacao`, {
        method: "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          template_id: templateAtual.id,
          tipo_destino: tipoDestinoNovo,
          destino_id: tipoDestinoNovo === "global" ? null : Number(destinoIdNovo),
          tempo_segundos: Number(tempoExibicaoNovo),
          modo: modoNovo,
          exclusoes: exclusoes
            .filter((exc) => exc.destino_id)
            .map((exc) => ({
              tipo_destino: exc.tipo,
              destino_id: Number(exc.destino_id),
              modo: "excluir",
            })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao vincular");
      }

      setTipoDestinoNovo("global");
      setDestinoIdNovo("");
      setTempoExibicaoNovo(30);
      setModoNovo("incluir");
      setExclusoes([]);

      await carregarRegras(templateAtual.id);
      alert("Destino vinculado com sucesso");
    } catch (err) {
      console.error("Erro ao vincular destino:", err);
      alert(err.message || "Erro ao vincular destino");
    } finally {
      setSalvandoRegra(false);
    }
  }

  async function carregarDestinos() {
    try {
      const [tvsRes, depRes, uniRes] = await Promise.all([
  fetchWithAuth("/tvs"),
  fetchWithAuth("/departamentos"),
  fetchWithAuth("/unidades"),
]);

      const tvsData = await tvsRes.json();
      const depData = await depRes.json();
      const uniData = await uniRes.json();

      setTvs(tvsData.data || []);
      setDepartamentos(depData.data || []);
      setUnidades(uniData.data || []);
    } catch (err) {
      console.error("Erro ao carregar destinos:", err);
    }
  }

  function salvarLayoutAutomatico(canvasAtualizado) {
    const tmpl = templateAtualRef.current;
    if (!tmpl?.id) return;

    clearTimeout(saveLayoutDebounceRef.current);

    saveLayoutDebounceRef.current = setTimeout(async () => {
      const tmplNoTimeout = templateAtualRef.current;
      if (!tmplNoTimeout?.id) return;

      try {
        const layout = canvasAtualizado.map((it) => ({
          id: it.id,
          x: it.x ?? 20,
          y: it.y ?? 20,
          width: it.width ?? 480,
          height: it.height ?? 270,
        }));

        const res = await fetch(`${API}/templates/${tmplNoTimeout.id}`, {
          method: "PUT",
          headers: getAuthHeaders(true),
          body: JSON.stringify({
  nome: tmplNoTimeout.nome || "",
  descricao: tmplNoTimeout.descricao || "",
  status: tmplNoTimeout.status || "rascunho",
  urgente: tmplNoTimeout.urgente ?? 0,
  duracao_segundos: Number(tmplNoTimeout.duracao_segundos) || 30,
  layout,
}),
        });

        const resJson = await res.json();
        console.log("Auto-save resposta:", res.status, resJson);
      } catch (err) {
        console.error("Erro ao salvar layout automático:", err);
      }
    }, 800);
  }

  async function carregarTemplatePorId(id, preservarPosicoes = false) {
    try {
      setLoadingTemplate(true);

      const res = await fetchWithAuth(`/templates/${id}`, {
        headers: getAuthHeaders(false),
      });

      const data = await res.json();
      console.log("TEMPLATE CARREGADO:", data);

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao carregar template");
      }

      const templateBase = data.data && !data.id ? data.data : data;
      const itensServidor = Array.isArray(templateBase.itens) ? templateBase.itens : [];

      const itensMesclados = preservarPosicoes
        ? itensServidor.map((item) => {
            const local = itensCanvas.find((c) => c.id === item.id);
            return local
              ? {
                  ...item,
                  x: local.x,
                  y: local.y,
                  width: local.width,
                  height: local.height,
                }
              : item;
          })
        : itensServidor;

      const itensFinal = itensMesclados.map((item) => {
        const cfg = item.config_json
          ? typeof item.config_json === "string"
            ? JSON.parse(item.config_json)
            : item.config_json
          : {};

        return {
          ...item,
          x:
            item.x !== undefined && item.x !== 20
              ? item.x
              : cfg.x ?? item.x ?? 20,
          y:
            item.y !== undefined && item.y !== 20
              ? item.y
              : cfg.y ?? item.y ?? 20,
          width:
            item.width && item.width !== 420
              ? item.width
              : cfg.width ?? item.width ?? 480,
          height:
            item.height && item.height !== 260
              ? item.height
              : cfg.height ?? item.height ?? 270,
        };
      });

      console.log(
        "ITENS DO SERVIDOR (final):",
        itensFinal.map((i) => ({
          id: i.id,
          titulo: i.titulo,
          x: i.x,
          y: i.y,
          width: i.width,
          height: i.height,
        }))
      );

      setTemplateAtual({
        ...templateBase,
        itens: itensFinal,
      });
    } catch (error) {
      console.error("Erro ao carregar template:", error);
      alert("Erro ao carregar template");
    } finally {
      setLoadingTemplate(false);
    }
  }

  async function carregarMidias() {
    try {
      setLoadingMidias(true);

      const res = await fetchWithAuth(`/midias`, {
        headers: getAuthHeaders(false),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.erro || data.message || "Erro ao carregar mídias");
      }

      setMidias(Array.isArray(data.data) ? data.data : []);
    } catch (error) {
      console.error("Erro ao carregar mídias:", error);
      alert("Erro ao carregar mídias");
    } finally {
      setLoadingMidias(false);
    }
  }

  async function criarTemplate() {
    if (!novoTemplate.nome.trim()) {
      alert("Informe o nome do template");
      return;
    }

    try {
      setSalvandoNovoTemplate(true);

      const res = await fetchWithAuth("/templates", {
        method: "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify(novoTemplate),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao criar template");
      }

      setNovoTemplate({
        nome: "",
        descricao: "",
        tipo: "template",
      });

      await carregarTemplates();

      const novoId = data.template_id || data.data?.template_id || data.data?.id || data.id;
      setTemplateIdSelecionado(String(novoId));

      alert("Template criado com sucesso");
    } catch (error) {
      console.error("Erro ao criar template:", error);
      alert(error.message || "Erro ao criar template");
    } finally {
      setSalvandoNovoTemplate(false);
    }
  }

  async function adicionarMidiaAoTemplate(midia) {
    if (!templateIdSelecionado) {
      alert("Selecione ou crie um template antes de adicionar mídias");
      return;
    }

    if (templateAtual?.id && itensCanvas.length > 0) {
      const layoutAtual = itensCanvas.map((item) => ({
        id: item.id,
        x: item.x ?? 20,
        y: item.y ?? 20,
        width: item.width ?? 420,
        height: item.height ?? 260,
      }));

      await fetch(`${API}/templates/${templateAtual.id}`, {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          nome: templateAtual.nome,
          descricao: templateAtual.descricao,
          status: templateAtual.status,
          urgente: templateAtual.urgente ?? 0,
          layout: layoutAtual,
        }),
      });
    }

    try {
      setSalvandoItem(true);

      const proximaOrdem = (templateAtual?.itens?.length || 0) + 1;

      const payload = {
        midia_id: midia.id,
        tipo_item: midia.tipo === "video" ? "video" : "imagem",
        titulo: midia.nome,
        duracao_segundos: Number(midia.duracao) || 10,
        ordem: proximaOrdem,
      };

      const res = await fetch(`${API}/templates/${templateIdSelecionado}/items`, {
        method: "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.erro || data.error || data.message || "Erro ao adicionar mídia ao template"
        );
      }

      const novoItemId = data.item_id || data.data?.item_id || data.data?.id || data.id;

      const novoItem = {
        id: novoItemId,
        midia_id: midia.id,
        titulo: midia.nome,
        tipo_item: midia.tipo === "video" ? "video" : "imagem",
        midia_nome: midia.nome,
        midia_arquivo: midia.arquivo,
        midia_tipo: midia.tipo,
        duracao_segundos: Number(midia.duracao) || 10,
        ordem: proximaOrdem,
        x: 40,
        y: 40,
        width: 480,
        height: 270,
      };

      setTemplateAtual((prev) => ({
        ...prev,
        itens: [...(prev?.itens || []), novoItem],
      }));

      setItensCanvas((prev) => {
        const atualizado = [...prev, novoItem];
        salvarLayoutAutomatico(atualizado);
        return atualizado;
      });
    } catch (error) {
      console.error("Erro ao adicionar mídia ao template:", error);
      alert(error.message || "Erro ao adicionar mídia ao template");
    } finally {
      setSalvandoItem(false);
    }
  }

  async function removerItem(itemId) {
    if (!templateIdSelecionado) return;

    const confirmar = window.confirm("Deseja remover este item do template?");
    if (!confirmar) return;

    try {
      const res = await fetch(`${API}/templates/${templateIdSelecionado}/items/${itemId}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao remover item");
      }

      setItensCanvas((prev) => prev.filter((it) => it.id !== itemId));
      setTemplateAtual((prev) => ({
        ...prev,
        itens: (prev?.itens || []).filter((it) => it.id !== itemId),
      }));
    } catch (error) {
      console.error("Erro ao remover item:", error);
      alert(error.message || "Erro ao remover item");
    }
  }

  async function atualizarDuracao(item, novaDuracao) {
    if (!templateIdSelecionado) return;

    try {
      const res = await fetch(`${API}/templates/${templateIdSelecionado}/items/${item.id}`, {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          titulo: item.titulo,
          duracao_segundos: Number(novaDuracao) || 10,
          ordem: item.ordem,
          ativo: item.ativo ?? 1,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || data.error || data.message || "Erro ao atualizar item");
      }

      setTemplateAtual((prev) => ({
        ...prev,
        itens: (prev?.itens || []).map((it) =>
          it.id === item.id
            ? { ...it, duracao_segundos: Number(novaDuracao) || 10 }
            : it
        ),
      }));

      setItensCanvas((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, duracao_segundos: Number(novaDuracao) || 10 }
            : it
        )
      );
    } catch (error) {
      console.error("Erro ao atualizar item:", error);
      alert(error.message || "Erro ao atualizar item");
    }
  }

  async function moverItem(item, direcao) {
    if (!templateAtual || !templateAtual.itens?.length) return;

    const itensOrdenadosLocal = [...templateAtual.itens].sort((a, b) => a.ordem - b.ordem);
    const indiceAtual = itensOrdenadosLocal.findIndex((it) => it.id === item.id);

    if (indiceAtual === -1) return;

    const novoIndice = direcao === "up" ? indiceAtual - 1 : indiceAtual + 1;
    if (novoIndice < 0 || novoIndice >= itensOrdenadosLocal.length) return;

    const itemAtual = itensOrdenadosLocal[indiceAtual];
    const itemDestino = itensOrdenadosLocal[novoIndice];

    try {
      await fetch(`${API}/templates/${templateIdSelecionado}/items/${itemAtual.id}`, {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          titulo: itemAtual.titulo,
          duracao_segundos: itemAtual.duracao_segundos,
          ordem: itemDestino.ordem,
          ativo: itemAtual.ativo ?? 1,
        }),
      });

      await fetch(`${API}/templates/${templateIdSelecionado}/items/${itemDestino.id}`, {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          titulo: itemDestino.titulo,
          duracao_segundos: itemDestino.duracao_segundos,
          ordem: itemAtual.ordem,
          ativo: itemDestino.ativo ?? 1,
        }),
      });

      setTemplateAtual((prev) => ({
        ...prev,
        itens: (prev?.itens || []).map((it) => {
          if (it.id === itemAtual.id) return { ...it, ordem: itemDestino.ordem };
          if (it.id === itemDestino.id) return { ...it, ordem: itemAtual.ordem };
          return it;
        }),
      }));
    } catch (error) {
      console.error("Erro ao reordenar item:", error);
      alert("Erro ao reordenar item");
    }
  }

  const itensOrdenados = useMemo(() => {
    return [...(templateAtual?.itens || [])].sort((a, b) => a.ordem - b.ordem);
  }, [templateAtual]);

  return (
    <DashboardLayout>
      <div style={{ padding: "24px" }}>
        <h1 style={{ marginBottom: "8px" }}>Templates</h1>
        <p style={{ color: "#555", marginBottom: "24px" }}>
          Monte templates reutilizáveis para as TVs corporativas.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "380px 1fr 420px",
            gap: "20px",
            alignItems: "start",
          }}
        >
          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              borderRadius: "16px",
              padding: "20px",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Novo template</h2>

            <div style={{ display: "grid", gap: "12px" }}>
              <input
                type="text"
                placeholder="Nome do template"
                value={novoTemplate.nome}
                onChange={(e) =>
                  setNovoTemplate((prev) => ({ ...prev, nome: e.target.value }))
                }
                style={inputStyle}
              />

              <textarea
                placeholder="Descrição"
                value={novoTemplate.descricao}
                onChange={(e) =>
                  setNovoTemplate((prev) => ({ ...prev, descricao: e.target.value }))
                }
                rows={4}
                style={{ ...inputStyle, resize: "vertical" }}
              />

              <select
                value={novoTemplate.tipo}
                onChange={(e) =>
                  setNovoTemplate((prev) => ({ ...prev, tipo: e.target.value }))
                }
                style={inputStyle}
              >
                <option value="template">Template</option>
                <option value="playlist">Playlist</option>
                <option value="campanha">Campanha</option>
              </select>

              <button
                onClick={criarTemplate}
                disabled={salvandoNovoTemplate}
                style={primaryButtonStyle}
              >
                {salvandoNovoTemplate ? "Criando..." : "Criar template"}
              </button>
            </div>

            <hr style={{ margin: "24px 0", borderColor: "#e5e7eb" }} />

            <h2>Selecionar template</h2>

            {loadingTemplates ? (
              <p>Carregando templates...</p>
            ) : (
              <select
                value={templateIdSelecionado}
                onChange={(e) => setTemplateIdSelecionado(e.target.value)}
                style={inputStyle}
              >
                <option value="">Selecione um template</option>
                {templates.map((template) => (
                  <option key={template.id} value={String(template.id)}>
                    #{template.id} • {template.nome}
                  </option>
                ))}
              </select>
            )}

            {templateAtual && (
              <div
                style={{
                  marginTop: "20px",
                  background: "#fff",
                  borderRadius: "12px",
                  padding: "16px",
                  border: "1px solid #e5e7eb",
                }}
              >
                <input
                  value={templateAtual.nome || ""}
                  onChange={(e) =>
                    setTemplateAtual((prev) => ({
                      ...prev,
                      nome: e.target.value,
                    }))
                  }
                  style={{
                    width: "100%",
                    fontSize: "18px",
                    fontWeight: "bold",
                    border: "none",
                    outline: "none",
                    background: "transparent",
                  }}
                />

                <textarea
                  value={templateAtual.descricao || ""}
                  onChange={(e) =>
                    setTemplateAtual((prev) => ({
                      ...prev,
                      descricao: e.target.value,
                    }))
                  }
                  placeholder="Descrição do template"
                  style={{
                    width: "100%",
                    marginTop: "8px",
                    borderRadius: "8px",
                    border: "1px solid #ddd",
                    padding: "8px",
                    resize: "vertical",
                    minHeight: "70px",
                    boxSizing: "border-box",
                  }}
                />
                <div style={{ marginTop: "12px" }}>
  <label
    style={{
      display: "block",
      fontSize: "14px",
      fontWeight: 600,
      marginBottom: "6px",
      color: "#374151",
    }}
  >
    Duração do template (segundos)
  </label>

  <input
    type="number"
    min="1"
    value={templateAtual.duracao_segundos || 30}
    onChange={(e) =>
      setTemplateAtual((prev) => ({
        ...prev,
        duracao_segundos: Number(e.target.value) || 30,
      }))
    }
    style={inputStyle}
  />
</div>

                <div style={{ color: "#666", fontSize: "14px", marginTop: "6px" }}>
                  Status: {templateAtual.status} • Versão: {templateAtual.versao_atual}
                </div>

                <div style={{ marginTop: "12px" }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(Number(templateAtual?.urgente ?? 0))}
                      onChange={async (e) => {
                        const novoUrgente = e.target.checked ? 1 : 0;

                        setTemplateAtual((prev) => ({
                          ...prev,
                          urgente: novoUrgente,
                        }));

                        try {
                          const res = await fetch(`${API}/templates/${templateAtual.id}`, {
                            method: "PUT",
                            headers: getAuthHeaders(true),
                           body: JSON.stringify({
                            nome: templateAtual.nome || "",
                            descricao: templateAtual.descricao || "",
                            status: templateAtual.status || "rascunho",
                            urgente: novoUrgente,
                            duracao_segundos: Number(templateAtual.duracao_segundos) || 30,
                          }),
                          });

                          const data = await res.json();

                          if (!res.ok) {
                            throw new Error(
                              data.erro || data.error || data.message || "Erro ao atualizar urgência"
                            );
                          }

                          await carregarTemplates();
                        } catch (err) {
                          alert("Erro ao atualizar urgência");
                          setTemplateAtual((prev) => ({
                            ...prev,
                            urgente: novoUrgente === 1 ? 0 : 1,
                          }));
                        }
                      }}
                    />
                    🚨 Template urgente (override global)
                  </label>
                </div>

                <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                  <button
                    onClick={async () => {
                      try {
                        const layout = itensCanvas.map((item) => ({
                          id: item.id,
                          x: item.x ?? 20,
                          y: item.y ?? 20,
                          width: item.width ?? 420,
                          height: item.height ?? 260,
                        }));

                        const res = await fetch(`${API}/templates/${templateAtual.id}`, {
                          method: "PUT",
                          headers: getAuthHeaders(true),
                          body: JSON.stringify({
                            nome: templateAtual.nome || "",
                            descricao: templateAtual.descricao || "",
                            status: templateAtual.status || "rascunho",
                            urgente: templateAtual.urgente ?? 0,
                            layout,
                          }),
                        });

                        const data = await res.json();

                        if (!res.ok) {
                          throw new Error(
                            data.erro || data.error || data.message || "Erro ao salvar template"
                          );
                        }

                        alert("Template salvo com sucesso");
                        await carregarTemplates();
                      } catch (err) {
                        console.error("Erro ao salvar template:", err);
                        alert(err.message || "Erro ao salvar template");
                      }
                    }}
                    style={{
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#16a34a",
                      color: "#fff",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    💾 Salvar
                  </button>

                  <button
                    onClick={async () => {
                      const confirmar = window.confirm(
                        "Deseja realmente excluir este template?"
                      );
                      if (!confirmar) return;

                      try {
                        const res = await fetch(`${API}/templates/${templateAtual.id}`, {
                          method: "DELETE",
                          headers: getAuthHeaders(false),
                        });

                        const data = await res.json();

                        if (!res.ok) {
                          throw new Error(
                            data.erro || data.error || data.message || "Erro ao excluir template"
                          );
                        }

                        alert("Template excluído com sucesso");
                        setTemplateAtual(null);
                        setTemplateIdSelecionado("");
                        setRegras([]);
                        await carregarTemplates();
                      } catch (err) {
                        alert(err.message || "Erro ao excluir template");
                      }
                    }}
                    style={{
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#dc2626",
                      color: "#fff",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    🗑 Excluir
                  </button>
                </div>

                <div
                  style={{
                    marginTop: "16px",
                    paddingTop: "16px",
                    borderTop: "1px solid #e5e7eb",
                  }}
                >
                  <strong style={{ display: "block", marginBottom: "10px" }}>
                    🎯 Regras de destino
                  </strong>

                  {loadingRegras ? (
                    <p style={{ color: "#666" }}>Carregando regras...</p>
                  ) : regras.length === 0 ? (
                    <p style={{ color: "#666" }}>
                      Nenhuma regra cadastrada para este template.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "10px", marginBottom: "12px" }}>
                      {regras.map((regra) => (
                        <div
                          key={regra.id}
                          style={{
                            border: "1px solid #e5e7eb",
                            borderRadius: "10px",
                            padding: "10px",
                            background: "#f9fafb",
                          }}
                        >
                          <div style={{ fontWeight: 600 }}>
                            {regra.tipo_destino.toUpperCase()}
                            {regra.destino_nome
                              ? ` • ${regra.destino_nome}`
                              : regra.destino_id
                              ? ` • ID ${regra.destino_id}`
                              : ""}
                          </div>

                          <div style={{ fontSize: "13px", color: "#666", marginTop: "4px" }}>
                            Tempo de exibição: {regra.tempo_segundos || 30}s
                          </div>

                          <button
                            onClick={() => excluirRegra(regra.id)}
                            style={{
                              marginTop: "8px",
                              padding: "6px 10px",
                              borderRadius: "6px",
                              border: "none",
                              background: "#dc2626",
                              color: "#fff",
                              cursor: "pointer",
                            }}
                          >
                            Excluir
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: "grid",
                      gap: "10px",
                      marginTop: "12px",
                      padding: "12px",
                      border: "1px solid #e5e7eb",
                      borderRadius: "10px",
                      background: "#f8fafc",
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: "14px" }}>
                      Nova regra de destino
                    </div>

                    <select
                      value={modoNovo}
                      onChange={(e) => setModoNovo(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="incluir">Incluir</option>
                      <option value="excluir">Excluir</option>
                    </select>

                    <select
                      value={tipoDestinoNovo}
                      onChange={(e) => {
                        setTipoDestinoNovo(e.target.value);
                        if (e.target.value === "global") {
                          setDestinoIdNovo("");
                        }
                      }}
                      style={inputStyle}
                    >
                      <option value="global">Global</option>
                      <option value="tv">TV</option>
                      <option value="departamento">Departamento</option>
                      <option value="unidade">Unidade</option>
                    </select>

                    {tipoDestinoNovo === "tv" && (
                      <select
                        value={destinoIdNovo}
                        onChange={(e) => setDestinoIdNovo(e.target.value)}
                        style={inputStyle}
                      >
                        <option value="">Selecione a TV</option>
                        {tvs.map((tv) => (
                          <option key={tv.id} value={tv.id}>
                            {tv.nome}
                          </option>
                        ))}
                      </select>
                    )}

                    {tipoDestinoNovo === "departamento" && (
                      <select
                        value={destinoIdNovo}
                        onChange={(e) => setDestinoIdNovo(e.target.value)}
                        style={inputStyle}
                      >
                        <option value="">Selecione o departamento</option>
                        {departamentos.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nome}
                          </option>
                        ))}
                      </select>
                    )}

                    {tipoDestinoNovo === "unidade" && (
                      <select
                        value={destinoIdNovo}
                        onChange={(e) => setDestinoIdNovo(e.target.value)}
                        style={inputStyle}
                      >
                        <option value="">Selecione a unidade</option>
                        {unidades.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nome}
                          </option>
                        ))}
                      </select>
                    )}

                    <input
                      type="number"
                      min="1"
                      placeholder="Tempo de exibição (segundos)"
                      value={tempoExibicaoNovo}
                      onChange={(e) => setTempoExibicaoNovo(e.target.value)}
                      style={inputStyle}
                    />

                    <div style={{ marginTop: "10px" }}>
                      <strong style={{ fontSize: "13px" }}>Exclusões</strong>

                      {exclusoes.map((exc, index) => (
                        <div
                          key={index}
                          style={{
                            display: "flex",
                            gap: "8px",
                            marginTop: "8px",
                            alignItems: "center",
                          }}
                        >
                          <select
                            value={exc.tipo}
                            onChange={(e) =>
                              atualizarExclusao(index, "tipo", e.target.value)
                            }
                            style={inputStyle}
                          >
                            <option value="unidade">Unidade</option>
                            <option value="departamento">Departamento</option>
                            <option value="tv">TV</option>
                          </select>

                          {exc.tipo === "unidade" && (
                            <select
                              value={exc.destino_id}
                              onChange={(e) =>
                                atualizarExclusao(index, "destino_id", e.target.value)
                              }
                              style={inputStyle}
                            >
                              <option value="">Selecione a unidade</option>
                              {unidades.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.nome}
                                </option>
                              ))}
                            </select>
                          )}

                          {exc.tipo === "departamento" && (
                            <select
                              value={exc.destino_id}
                              onChange={(e) =>
                                atualizarExclusao(index, "destino_id", e.target.value)
                              }
                              style={inputStyle}
                            >
                              <option value="">Selecione o departamento</option>
                              {departamentos.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.nome}
                                </option>
                              ))}
                            </select>
                          )}

                          {exc.tipo === "tv" && (
                            <select
                              value={exc.destino_id}
                              onChange={(e) =>
                                atualizarExclusao(index, "destino_id", e.target.value)
                              }
                              style={inputStyle}
                            >
                              <option value="">Selecione a TV</option>
                              {tvs.map((tv) => (
                                <option key={tv.id} value={tv.id}>
                                  {tv.nome}
                                </option>
                              ))}
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() => removerExclusao(index)}
                            style={{
                              padding: "8px 10px",
                              borderRadius: "8px",
                              border: "none",
                              background: "#dc2626",
                              color: "#fff",
                              cursor: "pointer",
                            }}
                          >
                            Excluir
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={adicionarExclusao}
                        style={{
                          marginTop: "10px",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: "1px solid #d1d5db",
                          background: "#fff",
                          cursor: "pointer",
                          fontWeight: 600,
                        }}
                      >
                        + Adicionar exclusão
                      </button>
                    </div>

                    <button
                      onClick={vincularDestino}
                      disabled={salvandoRegra}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: "none",
                        background: "#2563eb",
                        color: "#fff",
                        cursor: salvandoRegra ? "not-allowed" : "pointer",
                        fontWeight: 600,
                        opacity: salvandoRegra ? 0.7 : 1,
                      }}
                    >
                      {salvandoRegra ? "Vinculando..." : "🎯 Vincular destino"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              borderRadius: "16px",
              padding: "20px",
              minHeight: "650px",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Editor do template</h2>

            {!templateIdSelecionado && (
              <p style={{ color: "#666" }}>
                Selecione ou crie um template para começar.
              </p>
            )}

            {loadingTemplate && <p>Carregando template...</p>}

            {!loadingTemplate && templateAtual && (
              <>
                {itensOrdenados.length === 0 ? (
                  <p style={{ color: "#666" }}>Nenhum item no template ainda.</p>
                ) : (
                  <div ref={canvasContainerRef} style={{ width: "100%" }}>
                    <div
                      style={{
                        position: "relative",
                        width: "100%",
                        height: `${Math.round(CANVAS_H * canvasScale)}px`,
                        background: "#111827",
                        borderRadius: "12px",
                        overflow: "hidden",
                        border: "2px solid #374151",
                        boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          pointerEvents: "none",
                          zIndex: 0,
                          backgroundImage:
                            "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
                          backgroundSize: `${(CANVAS_W * canvasScale) / 16}px ${(CANVAS_H * canvasScale) / 9}px`,
                        }}
                      />

                      <div
                        style={{
                          position: "absolute",
                          bottom: 8,
                          right: 12,
                          zIndex: 10,
                          color: "rgba(255,255,255,0.3)",
                          fontSize: "11px",
                          fontFamily: "monospace",
                          pointerEvents: "none",
                        }}
                      >
                        {CANVAS_W} × {CANVAS_H} &nbsp;|&nbsp; 16:9
                      </div>

                      {itensCanvas.map((item) => (
                        <Rnd
                          key={item.id}
                          size={{
                            width: (item.width ?? 480) * canvasScale,
                            height: (item.height ?? 270) * canvasScale,
                          }}
                          position={{
                            x: (item.x ?? 20) * canvasScale,
                            y: (item.y ?? 20) * canvasScale,
                          }}
                          bounds="parent"
                          onDragStop={(e, d) => {
                            const vx = Math.round(d.x / canvasScale);
                            const vy = Math.round(d.y / canvasScale);

                            const canvasAtualizado = itensCanvas.map((it) =>
                              it.id === item.id ? { ...it, x: vx, y: vy } : it
                            );

                            setItensCanvas(canvasAtualizado);
                            setTemplateAtual((prev) => ({
                              ...prev,
                              itens: (prev?.itens || []).map((it) =>
                                it.id === item.id ? { ...it, x: vx, y: vy } : it
                              ),
                            }));
                            salvarLayoutAutomatico(canvasAtualizado);
                          }}
                          onResizeStop={(e, direction, ref, delta, position) => {
                            const novoWidth = Math.round(ref.offsetWidth / canvasScale);
                            const novoHeight = Math.round(ref.offsetHeight / canvasScale);
                            const vx = Math.round(position.x / canvasScale);
                            const vy = Math.round(position.y / canvasScale);

                            const canvasAtualizado = itensCanvas.map((it) =>
                              it.id === item.id
                                ? {
                                    ...it,
                                    width: novoWidth,
                                    height: novoHeight,
                                    x: vx,
                                    y: vy,
                                  }
                                : it
                            );

                            setItensCanvas(canvasAtualizado);
                            setTemplateAtual((prev) => ({
                              ...prev,
                              itens: (prev?.itens || []).map((it) =>
                                it.id === item.id
                                  ? {
                                      ...it,
                                      width: novoWidth,
                                      height: novoHeight,
                                      x: vx,
                                      y: vy,
                                    }
                                  : it
                              ),
                            }));
                            salvarLayoutAutomatico(canvasAtualizado);
                          }}
                        >
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              border: "2px solid #2563eb",
                              borderRadius: "8px",
                              overflow: "hidden",
                              background: "#111",
                              position: "relative",
                            }}
                          >
                            <div
                              style={{
                                position: "absolute",
                                top: "8px",
                                left: "8px",
                                zIndex: 2,
                                background: "rgba(0,0,0,0.6)",
                                color: "#fff",
                                padding: "4px 8px",
                                borderRadius: "6px",
                                fontSize: "12px",
                                fontWeight: 600,
                              }}
                            >
                              {item.titulo}
                            </div>

                            <div
                              style={{
                                position: "absolute",
                                top: "8px",
                                right: "8px",
                                zIndex: 2,
                                display: "flex",
                                gap: "6px",
                              }}
                            >
                              <button
                                onClick={() => removerItem(item.id)}
                                style={{
                                  padding: "6px 8px",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "#dc2626",
                                  color: "#fff",
                                  cursor: "pointer",
                                  fontSize: "12px",
                                }}
                              >
                                Remover
                              </button>
                            </div>

                            {item.midia_arquivo ? (
                              item.midia_tipo === "video" ? (
                                <video
                                  src={montarUrlMidia(item.midia_arquivo)}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                  }}
                                  autoPlay
                                  muted
                                  loop
                                  controls={false}
                                />
                              ) : (
                                <img
                                  src={montarUrlMidia(item.midia_arquivo)}
                                  alt={item.titulo}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                  }}
                                />
                              )
                            ) : (
                              <div
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: "#fff",
                                  fontSize: "14px",
                                }}
                              >
                                Item sem mídia
                              </div>
                            )}

                            <div
                              style={{
                                position: "absolute",
                                bottom: "8px",
                                left: "8px",
                                zIndex: 2,
                                background: "rgba(0,0,0,0.6)",
                                color: "#fff",
                                padding: "4px 8px",
                                borderRadius: "6px",
                                fontSize: "12px",
                              }}
                            >
                              {item.duracao_segundos || 10}s
                            </div>
                          </div>
                        </Rnd>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              borderRadius: "16px",
              padding: "20px",
              minHeight: "650px",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Biblioteca de mídias</h2>

            {loadingMidias ? (
              <p>Carregando mídias...</p>
            ) : (
              <div style={{ display: "grid", gap: "14px" }}>
                {midias.map((midia) => (
                  <div
                    key={midia.id}
                    style={{
                      background: "#fff",
                      border: "1px solid #e5e7eb",
                      borderRadius: "12px",
                      padding: "14px",
                    }}
                  >
                    <div style={{ marginBottom: "12px" }}>
                      {midia.tipo === "video" ? (
                        <video
                          src={montarUrlMidia(midia.arquivo)}
                          style={bibliotecaPreviewStyle}
                        />
                      ) : (
                        <img
                          src={montarUrlMidia(midia.arquivo)}
                          alt={midia.nome}
                          style={bibliotecaPreviewStyle}
                        />
                      )}
                    </div>

                    <div style={{ fontWeight: 700 }}>{midia.nome}</div>
                    <div style={{ color: "#666", fontSize: "14px", marginTop: "4px" }}>
                      {midia.tipo} • {midia.duracao || "-"}s
                    </div>

                    <button
                      onClick={() => adicionarMidiaAoTemplate(midia)}
                      disabled={!templateIdSelecionado || salvandoItem}
                      style={{
                        ...primaryButtonStyle,
                        width: "100%",
                        marginTop: "12px",
                        opacity: !templateIdSelecionado || salvandoItem ? 0.6 : 1,
                      }}
                    >
                      {salvandoItem ? "Adicionando..." : "Adicionar ao template"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

const inputStyle = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: "10px",
  border: "1px solid #d1d5db",
  outline: "none",
  boxSizing: "border-box",
  background: "#fff",
};

const primaryButtonStyle = {
  padding: "12px 16px",
  borderRadius: "10px",
  border: "none",
  background: "#2563eb",
  color: "#fff",
  fontWeight: 600,
  cursor: "pointer",
};

const bibliotecaPreviewStyle = {
  width: "100%",
  height: "160px",
  objectFit: "cover",
  borderRadius: "10px",
  border: "1px solid #e5e7eb",
};