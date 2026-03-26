import { useEffect, useMemo, useRef, useState } from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { fetchWithAuth } from "../../services/api";

const MINUTOS_DIA = 24 * 60;
const PIXELS_POR_MINUTO_BASE = 2;
const TV_ID_FIXO = 1;

const SNAP_MINUTOS = 5;
const TRACK_HEIGHT = 96;
const BLOCO_HEIGHT = 56;
const BLOCO_TOP = 20;

function formatarHora(minuto, comSegundos = false) {
  const h = Math.floor(minuto / 60);
  const m = minuto % 60;
  const base = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return comSegundos ? `${base}:00` : base;
}

function gerarMarcacoes() {
  const marcas = [];
  for (let minuto = 0; minuto <= MINUTOS_DIA; minuto += 60) {
    marcas.push({
      minuto,
      label: formatarHora(minuto === MINUTOS_DIA ? MINUTOS_DIA - 1 : minuto),
    });
  }
  return marcas;
}

function dataHoje() {
  const d = new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

async function lerRespostaSegura(res) {
  const contentType = res.headers.get("content-type") || "";
  const texto = await res.text();

  if (!texto) return null;

  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(texto);
    } catch {
      throw new Error("Resposta JSON inválida do servidor");
    }
  }

  return { raw: texto };
}

export default function ProgramacaoTimeline() {
  const [templates, setTemplates] = useState([]);
  const [blocos, setBlocos] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [loadingProgramacao, setLoadingProgramacao] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [dragPreview, setDragPreview] = useState(null);
  const [resizing, setResizing] = useState(null);

  const timelineRef = useRef(null);
  const marcacoes = useMemo(() => gerarMarcacoes(), []);
  const PIXELS_POR_MINUTO = PIXELS_POR_MINUTO_BASE * zoom;
  const LARGURA_TIMELINE = MINUTOS_DIA * PIXELS_POR_MINUTO;

  useEffect(() => {
    carregarTemplates();
    carregarProgramacao();
  }, []);

  useEffect(() => {
    if (!resizing) return;

    function handleMouseMove(event) {
      if (!timelineRef.current) return;

      const rect = timelineRef.current.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const minuto = snapMinuto(
        limitarMinuto(Math.round(x / PIXELS_POR_MINUTO))
      );

      const inicio = resizing.inicioMinuto;
      let novaDuracaoMinutos = minuto - inicio;

      if (novaDuracaoMinutos < 1) {
        novaDuracaoMinutos = 1;
      }

      const conflito = temConflitoRange(
        inicio,
        inicio + novaDuracaoMinutos,
        resizing.id
      );

      setDragPreview({
        tipo: "resize",
        id: resizing.id,
        inicioMinuto: inicio,
        fimMinuto: inicio + novaDuracaoMinutos,
        valido: !conflito,
      });
    }

    async function handleMouseUp() {
      if (!dragPreview || !resizing) {
        setResizing(null);
        setDragPreview(null);
        return;
      }

      if (!dragPreview.valido) {
        setResizing(null);
        setDragPreview(null);
        return;
      }

      // FIX 2: enviando duracao_minutos em vez de duracao_segundos
      const duracaoMinutos = Math.max(
        1,
        dragPreview.fimMinuto - dragPreview.inicioMinuto
      );

      try {
        const res = await fetchWithAuth(`/programacao-timeline/${resizing.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            hora_inicio: formatarHora(dragPreview.inicioMinuto, true),
            duracao_minutos: duracaoMinutos, // ✅ corrigido
          }),
        });

        const data = await lerRespostaSegura(res);

        if (!res.ok) {
          throw new Error(data?.error || data?.message || "Erro ao redimensionar bloco");
        }

        await carregarProgramacao();
      } catch (error) {
        console.error("Erro ao redimensionar bloco:", error);
        alert(error.message || "Erro ao redimensionar bloco");
      } finally {
        setResizing(null);
        setDragPreview(null);
      }
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizing, dragPreview, PIXELS_POR_MINUTO, blocos]);

  async function carregarTemplates() {
    try {
      setLoadingTemplates(true);

      const res = await fetchWithAuth("/templates");
      const data = await lerRespostaSegura(res);

      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Erro ao carregar templates");
      }

      setTemplates(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar templates:", error);
      setTemplates([]);
      alert(error.message || "Erro ao carregar templates");
    } finally {
      setLoadingTemplates(false);
    }
  }

  async function carregarProgramacao() {
    try {
      setLoadingProgramacao(true);

      const res = await fetchWithAuth(
        `/programacao-timeline?tv_id=${TV_ID_FIXO}&data=${dataHoje()}`
      );

      const data = await lerRespostaSegura(res);

      if (!res.ok) {
        throw new Error(
          data?.error ||
            data?.message ||
            `Erro ao carregar programação (${res.status})`
        );
      }

      const lista = Array.isArray(data) ? data : [];

      const blocosConvertidos = lista.map((item) => {
        const [h, m] = String(item.hora_inicio || "00:00:00")
          .split(":")
          .map(Number);

        const inicioMinuto = h * 60 + m;

        // FIX 3: banco agora salva duracao_minutos, não duracao_segundos
        const duracaoMinutos = Math.max(1, Number(item.duracao_minutos) || 1); // ✅ corrigido
        const duracaoSegundos = duracaoMinutos * 60;

        return {
          id: item.id,
          template_id: item.template_id,
          nome: item.template_nome || item.nome || `Template ${item.template_id}`,
          inicioMinuto,
          duracaoSegundos,
          duracaoMinutos,
          fimMinuto: Math.min(MINUTOS_DIA, inicioMinuto + duracaoMinutos),
        };
      });

      setBlocos(blocosConvertidos);
    } catch (error) {
      console.error("Erro ao carregar programação:", error);
      setBlocos([]);
    } finally {
      setLoadingProgramacao(false);
    }
  }

  function obterDuracaoTemplate(template) {
    const valor =
      Number(template?.duracao_segundos) ||
      Number(template?.tempo_segundos) ||
      Number(template?.duracao) ||
      60;

    return valor > 0 ? valor : 60;
  }

  function limitarMinuto(minuto) {
    return Math.max(0, Math.min(MINUTOS_DIA - 1, minuto));
  }

  function snapMinuto(minuto) {
    return Math.round(minuto / SNAP_MINUTOS) * SNAP_MINUTOS;
  }

  function temConflitoRange(novoInicio, novoFim, ignorarId = null) {
    return blocos.some((b) => {
      if (ignorarId && String(b.id) === String(ignorarId)) return false;
      return novoInicio < b.fimMinuto && novoFim > b.inicioMinuto;
    });
  }

  function handleDragStartTemplate(event, template) {
    event.dataTransfer.setData("tipo", "template");
    event.dataTransfer.setData("template", JSON.stringify(template));
  }

  function handleDragStartBloco(event, bloco) {
    event.dataTransfer.setData("tipo", "bloco");
    event.dataTransfer.setData(
      "bloco",
      JSON.stringify({
        id: bloco.id,
        duracaoMinutos: bloco.duracaoMinutos, // ✅ passando minutos diretamente
        inicioMinuto: bloco.inicioMinuto,
      })
    );
  }

  function handleDragOverTimeline(event) {
    event.preventDefault();

    if (!timelineRef.current || resizing) return;

    const rect = timelineRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const minutoBruto = Math.round(x / PIXELS_POR_MINUTO);
    const inicioMinuto = snapMinuto(limitarMinuto(minutoBruto));

    const tipo = event.dataTransfer.getData("tipo");
    const rawTemplate = event.dataTransfer.getData("template");
    const rawBloco = event.dataTransfer.getData("bloco");

    if (tipo === "template" && rawTemplate) {
      const template = JSON.parse(rawTemplate);
      const duracaoSegundos = obterDuracaoTemplate(template);
      const duracaoMinutos = Math.max(1, Math.ceil(duracaoSegundos / 60));
      const fimMinuto = Math.min(MINUTOS_DIA, inicioMinuto + duracaoMinutos);

      setDragPreview({
        tipo: "template",
        inicioMinuto,
        fimMinuto,
        valido: !temConflitoRange(inicioMinuto, fimMinuto),
      });
      return;
    }

    if (tipo === "bloco" && rawBloco) {
      const bloco = JSON.parse(rawBloco);
      const duracaoMinutos = Math.max(1, Number(bloco.duracaoMinutos)); // ✅ lendo minutos
      const fimMinuto = Math.min(MINUTOS_DIA, inicioMinuto + duracaoMinutos);

      setDragPreview({
        tipo: "bloco",
        id: bloco.id,
        inicioMinuto,
        fimMinuto,
        valido: !temConflitoRange(inicioMinuto, fimMinuto, bloco.id),
      });
    }
  }

  function limparPreview() {
    if (!resizing) {
      setDragPreview(null);
    }
  }

  async function handleDropTimeline(event) {
    event.preventDefault();

    const tipo = event.dataTransfer.getData("tipo");
    const rawTemplate = event.dataTransfer.getData("template");
    const rawBloco = event.dataTransfer.getData("bloco");

    if (!timelineRef.current || (!rawTemplate && !rawBloco)) {
      setDragPreview(null);
      return;
    }

    const rect = timelineRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const minutoInicial = snapMinuto(
      limitarMinuto(Math.round(x / PIXELS_POR_MINUTO))
    );

    try {
      if (tipo === "template" && rawTemplate) {
        const template = JSON.parse(rawTemplate);
        const duracaoSegundos = obterDuracaoTemplate(template);
        const duracaoMinutos = Math.max(1, Math.ceil(duracaoSegundos / 60));
        const fimMinuto = Math.min(MINUTOS_DIA, minutoInicial + duracaoMinutos);

        if (temConflitoRange(minutoInicial, fimMinuto)) {
          setDragPreview(null);
          alert("Já existe um bloco nesse horário");
          return;
        }

        // FIX 1: enviando duracao_minutos em vez de duracao_segundos
        const res = await fetchWithAuth("/programacao-timeline", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            tv_id: TV_ID_FIXO,
            template_id: template.id,
            data: dataHoje(),
            hora_inicio: formatarHora(minutoInicial, true),
            duracao_minutos: duracaoMinutos, // ✅ corrigido
          }),
        });

        const data = await lerRespostaSegura(res);

        if (!res.ok) {
          throw new Error(data?.error || data?.message || "Erro ao salvar programação");
        }

        await carregarProgramacao();
        setDragPreview(null);
        return;
      }

      if (tipo === "bloco" && rawBloco) {
        const bloco = JSON.parse(rawBloco);
        const duracaoMinutos = Math.max(1, Number(bloco.duracaoMinutos)); // ✅ lendo minutos
        const fimMinuto = Math.min(MINUTOS_DIA, minutoInicial + duracaoMinutos);

        if (temConflitoRange(minutoInicial, fimMinuto, bloco.id)) {
          setDragPreview(null);
          return;
        }

        // FIX 4: adicionando duracao_minutos no PUT de mover bloco
        const res = await fetchWithAuth(`/programacao-timeline/${bloco.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            hora_inicio: formatarHora(minutoInicial, true),
            duracao_minutos: duracaoMinutos, // ✅ corrigido
          }),
        });

        const data = await lerRespostaSegura(res);

        if (!res.ok) {
          throw new Error(data?.error || data?.message || "Erro ao mover bloco");
        }

        await carregarProgramacao();
        setDragPreview(null);
      }
    } catch (error) {
      console.error("Erro ao salvar/mover programação:", error);
      alert(error.message || "Erro ao salvar programação");
      setDragPreview(null);
    }
  }

  async function removerBloco(id) {
    try {
      const res = await fetchWithAuth(`/programacao-timeline/${id}`, {
        method: "DELETE",
      });

      const data = await lerRespostaSegura(res);

      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Erro ao remover bloco");
      }

      await carregarProgramacao();
    } catch (error) {
      console.error("Erro ao remover bloco:", error);
      alert(error.message || "Erro ao remover bloco");
    }
  }

  function iniciarResize(event, bloco) {
    event.preventDefault();
    event.stopPropagation();

    setResizing({
      id: bloco.id,
      inicioMinuto: bloco.inicioMinuto,
    });
  }

  return (
    <DashboardLayout>
      <div style={{ padding: "24px" }}>
        <h1 style={{ marginBottom: "8px" }}>Programação por Timeline</h1>

        <p style={{ color: "#555", marginBottom: "24px" }}>
          Arraste o template da lateral para o horário desejado. A duração usada
          é a do próprio template.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "320px 1fr",
            gap: "20px",
            alignItems: "start",
          }}
        >
          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              borderRadius: "16px",
              padding: "16px",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Templates</h2>

            {loadingTemplates ? (
              <p>Carregando templates...</p>
            ) : templates.length === 0 ? (
              <p>Nenhum template encontrado.</p>
            ) : (
              <div style={{ display: "grid", gap: "12px" }}>
                {templates.map((template) => (
                  <div
                    key={template.id}
                    draggable
                    onDragStart={(event) => handleDragStartTemplate(event, template)}
                    style={{
                      background: "#fff",
                      border: "1px solid #dbe2ea",
                      borderRadius: "12px",
                      padding: "14px",
                      cursor: "grab",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{template.nome}</div>
                    <div style={{ fontSize: "13px", color: "#666", marginTop: "6px" }}>
                      ID: {template.id}
                    </div>
                    <div style={{ fontSize: "13px", color: "#666", marginTop: "4px" }}>
                      Duração: {obterDuracaoTemplate(template)}s
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            style={{
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              borderRadius: "16px",
              padding: "16px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <h2 style={{ margin: 0 }}>Timeline do dia</h2>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
                  }
                  style={{
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    background: "#fff",
                    padding: "6px 10px",
                    cursor: "pointer",
                  }}
                >
                  -
                </button>

                <div
                  style={{
                    minWidth: "60px",
                    textAlign: "center",
                    fontSize: "13px",
                    color: "#475569",
                  }}
                >
                  {Math.round(zoom * 100)}%
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))
                  }
                  style={{
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    background: "#fff",
                    padding: "6px 10px",
                    cursor: "pointer",
                  }}
                >
                  +
                </button>
              </div>
            </div>

            {loadingProgramacao && (
              <p style={{ fontSize: "13px", color: "#666" }}>
                Carregando programação...
              </p>
            )}

            <div style={{ overflowX: "auto", overflowY: "auto", maxHeight: "320px" }}>
              <div style={{ minWidth: `${LARGURA_TIMELINE}px` }}>
                <div
                  style={{
                    position: "relative",
                    width: `${LARGURA_TIMELINE}px`,
                    height: "40px",
                    borderBottom: "1px solid #cbd5e1",
                    marginBottom: "10px",
                    background: "#f8fafc",
                  }}
                >
                  {marcacoes.map((marca) => (
                    <div
                      key={marca.minuto}
                      style={{
                        position: "absolute",
                        left: `${marca.minuto * PIXELS_POR_MINUTO}px`,
                        top: 0,
                        transform: "translateX(-50%)",
                        fontSize: "12px",
                        color: "#475569",
                      }}
                    >
                      {marca.label}
                    </div>
                  ))}
                </div>

                <div
                  ref={timelineRef}
                  onDrop={handleDropTimeline}
                  onDragOver={handleDragOverTimeline}
                  onDragLeave={limparPreview}
                  style={{
                    position: "relative",
                    width: `${LARGURA_TIMELINE}px`,
                    height: `${TRACK_HEIGHT}px`,
                    background: "#fff",
                    border: "1px solid #cbd5e1",
                    borderRadius: "12px",
                    overflow: "hidden",
                  }}
                >
                  {marcacoes.map((marca) => (
                    <div
                      key={marca.minuto}
                      style={{
                        position: "absolute",
                        left: `${marca.minuto * PIXELS_POR_MINUTO}px`,
                        top: 0,
                        bottom: 0,
                        width: "1px",
                        background: "#e2e8f0",
                      }}
                    />
                  ))}

                  <div
                    style={{
                      position: "absolute",
                      top: `${BLOCO_TOP - 8}px`,
                      left: 0,
                      right: 0,
                      height: `${BLOCO_HEIGHT + 16}px`,
                      background: "rgba(148, 163, 184, 0.08)",
                      borderTop: "1px solid rgba(203, 213, 225, 0.8)",
                      borderBottom: "1px solid rgba(203, 213, 225, 0.8)",
                    }}
                  />

                  {dragPreview && (
                    <div
                      style={{
                        position: "absolute",
                        left: `${dragPreview.inicioMinuto * PIXELS_POR_MINUTO}px`,
                        top: `${BLOCO_TOP}px`,
                        width: `${(dragPreview.fimMinuto - dragPreview.inicioMinuto) * PIXELS_POR_MINUTO}px`,
                        height: `${BLOCO_HEIGHT}px`,
                        borderRadius: "10px",
                        boxSizing: "border-box",
                        border: dragPreview.valido
                          ? "2px dashed #2563eb"
                          : "2px dashed #dc2626",
                        background: dragPreview.valido
                          ? "rgba(37, 99, 235, 0.18)"
                          : "rgba(220, 38, 38, 0.18)",
                        pointerEvents: "none",
                      }}
                    />
                  )}

                  {blocos.map((bloco) => {
                    const largura = bloco.duracaoMinutos * PIXELS_POR_MINUTO;
                    const compacto = largura < 90;

                    return (
                      <div
                        key={bloco.id}
                        draggable
                        onDragStart={(event) => handleDragStartBloco(event, bloco)}
                        title={`${bloco.nome} | ${formatarHora(
                          bloco.inicioMinuto
                        )} - ${formatarHora(
                          Math.min(bloco.fimMinuto, MINUTOS_DIA - 1)
                        )}`}
                        style={{
                          position: "absolute",
                          left: `${bloco.inicioMinuto * PIXELS_POR_MINUTO}px`,
                          top: `${BLOCO_TOP}px`,
                          width: `${largura}px`,
                          height: `${BLOCO_HEIGHT}px`,
                          background: "#2563eb",
                          color: "#fff",
                          borderRadius: "10px",
                          padding: compacto ? "0" : "8px 28px 8px 8px",
                          boxSizing: "border-box",
                          overflow: "hidden",
                          boxShadow: "0 4px 10px rgba(37,99,235,0.25)",
                          cursor: "grab",
                          userSelect: "none",
                        }}
                      >
                        {!compacto && (
                          <>
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {bloco.nome}
                            </div>

                            <div style={{ fontSize: "11px", marginTop: "4px" }}>
                              {formatarHora(bloco.inicioMinuto)} -{" "}
                              {formatarHora(
                                Math.min(bloco.fimMinuto, MINUTOS_DIA - 1)
                              )}
                            </div>

                            <button
                              onClick={() => removerBloco(bloco.id)}
                              style={{
                                marginTop: "6px",
                                fontSize: "10px",
                                padding: "2px 6px",
                                border: "none",
                                borderRadius: "6px",
                                cursor: "pointer",
                              }}
                            >
                              remover
                            </button>
                          </>
                        )}

                        <div
                          onMouseDown={(event) => iniciarResize(event, bloco)}
                          style={{
                            position: "absolute",
                            top: 0,
                            right: 0,
                            width: compacto ? "6px" : "12px",
                            height: "100%",
                            cursor: "ew-resize",
                            background: "rgba(255,255,255,0.15)",
                            borderTopRightRadius: "10px",
                            borderBottomRightRadius: "10px",
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div style={{ marginTop: "14px", fontSize: "13px", color: "#666" }}>
              Timeline visual de 00:00 a 23:59 com snap em grade, preview ao arrastar,
              mover bloco existente, resize lateral e zoom.
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}