import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";

const API = "http://localhost:3001/api";
const FETCH_TIMEOUT = 8000;

// =========================
// HELPERS
// =========================
function salvarCache(tv, playlist) {
  localStorage.setItem("player_tv", JSON.stringify(tv));
  localStorage.setItem("player_playlist", JSON.stringify(playlist));
  localStorage.setItem("player_last_sync", new Date().toISOString());
}

function carregarCache() {
  const tv = localStorage.getItem("player_tv");
  const playlist = localStorage.getItem("player_playlist");
  const lastSync = localStorage.getItem("player_last_sync");

  return {
    tv: tv ? JSON.parse(tv) : null,
    playlist: playlist ? JSON.parse(playlist) : [],
    lastSync: lastSync || null,
  };
}

async function fetchComTimeout(url, options = {}, timeout = FETCH_TIMEOUT) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

function normalizarPlaylist(data) {
  if (!Array.isArray(data)) return [];

  return data.filter((item) => {
    if (!item) return false;
    if (!item.tipo) return false;
    if (!item.url) return false;

    const tipoValido = item.tipo === "imagem" || item.tipo === "video";
    return tipoValido;
  });
}

export default function Player() {
  const { token } = useParams();

  const [tv, setTv] = useState(null);
  const [playlist, setPlaylist] = useState([]);
  const [index, setIndex] = useState(0);
  const [modoOffline, setModoOffline] = useState(false);
  const [ultimaSync, setUltimaSync] = useState(null);
  const [statusMensagem, setStatusMensagem] = useState("Carregando player...");
  const [falhasMidia, setFalhasMidia] = useState({});

  const timerRef = useRef(null);

  // =========================
  // INDEX SEGURO
  // =========================
  const ajustarIndexSeguro = useCallback((novaPlaylist, indexAtual) => {
    if (!Array.isArray(novaPlaylist) || novaPlaylist.length === 0) {
      return 0;
    }

    if (indexAtual >= novaPlaylist.length) {
      return 0;
    }

    return indexAtual;
  }, []);

  // =========================
  // PRÓXIMO ITEM
  // =========================
  const proximoItem = useCallback(() => {
    setIndex((prev) => {
      if (playlist.length === 0) return 0;
      return (prev + 1) % playlist.length;
    });
  }, [playlist.length]);

  // =========================
  // MARCAR FALHA DE MÍDIA
  // =========================
  const marcarFalhaMidia = useCallback(
    (item) => {
      if (!item?.id) {
        proximoItem();
        return;
      }

      setFalhasMidia((prev) => ({
        ...prev,
        [item.id]: (prev[item.id] || 0) + 1,
      }));

      console.error("Falha ao carregar mídia:", item);

      setTimeout(() => {
        proximoItem();
      }, 500);
    },
    [proximoItem]
  );

  // =========================
  // CARREGAR DADOS ONLINE
  // =========================
  const carregarOnline = useCallback(async () => {
    const resTv = await fetchComTimeout(`${API}/tvs/player/${token}`);
    if (!resTv.ok) {
      throw new Error("Falha ao carregar TV");
    }

    const dataTv = await resTv.json();

    const resPlaylist = await fetchComTimeout(
      `${API}/tvs/${dataTv.id}/playlist`
    );
    if (!resPlaylist.ok) {
      throw new Error("Falha ao carregar playlist");
    }

    const dataPlaylist = await resPlaylist.json();
    const playlistNormalizada = normalizarPlaylist(dataPlaylist);

    return {
      tv: dataTv,
      playlist: playlistNormalizada,
    };
  }, [token]);

  // =========================
  // CARGA INICIAL
  // =========================
  const carregarPlayer = useCallback(async () => {
    setStatusMensagem("Carregando player...");

    try {
      const dados = await carregarOnline();

      setTv(dados.tv);
      setPlaylist(dados.playlist);
      setIndex(0);
      setModoOffline(false);
      setFalhasMidia({});

      const agora = new Date().toISOString();
      setUltimaSync(agora);
      salvarCache(dados.tv, dados.playlist);

      if (dados.playlist.length === 0) {
        setStatusMensagem("Nenhum conteúdo válido disponível.");
      } else {
        setStatusMensagem("");
      }

      console.log("🟢 Player ONLINE");
    } catch (error) {
      console.error("⚠️ Falha online, tentando cache:", error);

      const cache = carregarCache();
      const playlistCache = normalizarPlaylist(cache.playlist);

      if (cache.tv && playlistCache.length > 0) {
        setTv(cache.tv);
        setPlaylist(playlistCache);
        setIndex(0);
        setModoOffline(true);
        setUltimaSync(cache.lastSync || null);
        setStatusMensagem("");
        setFalhasMidia({});

        console.log("🟡 Player OFFLINE (usando cache)");
      } else {
        setTv(null);
        setPlaylist([]);
        setModoOffline(true);
        setStatusMensagem("Não foi possível carregar conteúdo da TV.");
      }
    }
  }, [carregarOnline]);

  // =========================
  // SINCRONIZAÇÃO
  // =========================
  const sincronizarPlayer = useCallback(async () => {
    try {
      const dados = await carregarOnline();

      setTv(dados.tv);
      setModoOffline(false);

      setPlaylist((playlistAtual) => {
        const mudou =
          JSON.stringify(playlistAtual) !== JSON.stringify(dados.playlist);

        if (!mudou) {
          return playlistAtual;
        }

        setIndex((indexAtual) =>
          ajustarIndexSeguro(dados.playlist, indexAtual)
        );

        return dados.playlist;
      });

      const agora = new Date().toISOString();
      setUltimaSync(agora);
      salvarCache(dados.tv, dados.playlist);

      if (dados.playlist.length === 0) {
        setStatusMensagem("Nenhum conteúdo válido disponível.");
      } else {
        setStatusMensagem("");
      }

      console.log("🔄 Player sincronizado com sucesso");
    } catch (error) {
      console.error("Erro ao sincronizar player:", error);

      const cache = carregarCache();
      const playlistCache = normalizarPlaylist(cache.playlist);

      if (cache.tv && playlistCache.length > 0) {
        setModoOffline(true);
        setUltimaSync(cache.lastSync || null);
        setStatusMensagem("");
      } else {
        setModoOffline(true);
        setStatusMensagem("Sem conexão e sem conteúdo em cache.");
      }
    }
  }, [ajustarIndexSeguro, carregarOnline]);

  // =========================
  // CARGA INICIAL
  // =========================
  useEffect(() => {
    if (!token) return;
    carregarPlayer();
  }, [token, carregarPlayer]);

  // =========================
  // HEARTBEAT
  // =========================
  useEffect(() => {
    if (!token) return;

    async function enviarHeartbeat() {
      try {
        await fetchComTimeout(`${API}/tvs/heartbeat/${token}`, {
          method: "POST",
        });
      } catch (error) {
        console.error("Erro ao enviar heartbeat:", error);
      }
    }

    enviarHeartbeat();

    const interval = setInterval(() => {
      enviarHeartbeat();
    }, 30000);

    return () => clearInterval(interval);
  }, [token]);

  // =========================
  // POLLING DE SINCRONIZAÇÃO
  // =========================
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(() => {
      sincronizarPlayer();
    }, 60000);

    return () => clearInterval(interval);
  }, [token, sincronizarPlayer]);

  // =========================
  // COMANDOS
  // =========================
  useEffect(() => {
    if (!token) return;

    async function verificarComando() {
      try {
        const res = await fetchComTimeout(`${API}/tvs/comando/player/${token}`);
        if (!res.ok) return;

        const data = await res.json();

        if (!data.comando) return;

        if (data.comando === "reload") {
          console.log("📡 Comando reload recebido");
          await sincronizarPlayer();
        }
      } catch (error) {
        console.error("Erro ao verificar comando:", error);
      }
    }

    verificarComando();

    const interval = setInterval(() => {
      verificarComando();
    }, 10000);

    return () => clearInterval(interval);
  }, [token, sincronizarPlayer]);

  // =========================
  // LOOP DE IMAGEM
  // =========================
  useEffect(() => {
    if (playlist.length === 0) return;

    const itemAtual = playlist[index];
    if (!itemAtual) return;

    if (itemAtual.tipo === "imagem") {
      const tempo = (itemAtual.duracao || 10) * 1000;

      timerRef.current = setTimeout(() => {
        proximoItem();
      }, tempo);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [index, playlist, proximoItem]);

  // =========================
  // PROTEÇÃO CONTRA ITEM INVÁLIDO
  // =========================
  useEffect(() => {
    if (playlist.length === 0) return;

    const item = playlist[index];
    if (!item || !item.tipo || !item.url) {
      console.warn("Item inválido na playlist, pulando...");
      const timeout = setTimeout(() => {
        proximoItem();
      }, 300);
      return () => clearTimeout(timeout);
    }
  }, [index, playlist, proximoItem]);

  // =========================
  // TELAS DE ESTADO
  // =========================
  if (!tv && playlist.length === 0) {
    return (
      <div style={styles.centerColumn}>
        <h1 style={styles.title}>Player da TV</h1>
        <p style={styles.message}>{statusMensagem}</p>
      </div>
    );
  }

  if (playlist.length === 0) {
    return (
      <div style={styles.centerColumn}>
        <h1 style={styles.title}>Player da TV</h1>
        <p style={styles.message}>
          {statusMensagem || "Nenhum conteúdo disponível."}
        </p>
      </div>
    );
  }

  const item = playlist[index];
  const falhasDoItem = falhasMidia[item?.id] || 0;

  return (
    <div style={styles.container}>
      <div style={styles.status(modoOffline)}>
        {modoOffline ? "OFFLINE" : "ONLINE"}
      </div>

      {ultimaSync && (
        <div style={styles.syncInfo}>
          Última sync: {new Date(ultimaSync).toLocaleString("pt-BR")}
        </div>
      )}

      {falhasDoItem > 0 && (
        <div style={styles.warnInfo}>
          Mídia com falha detectada. Tentando próximo item...
        </div>
      )}

      {item?.tipo === "imagem" && (
        <img
          key={`${item.id}-${index}`}
          src={item.url}
          alt="Conteúdo"
          style={styles.media}
          onError={() => marcarFalhaMidia(item)}
        />
      )}

      {item?.tipo === "video" && (
        <video
          key={`${item.id}-${index}`}
          src={item.url}
          autoPlay
          muted
          playsInline
          onEnded={proximoItem}
          onError={() => marcarFalhaMidia(item)}
          style={styles.media}
        />
      )}
    </div>
  );
}

const styles = {
  container: {
    width: "100vw",
    height: "100vh",
    background: "black",
    overflow: "hidden",
    position: "relative",
  },
  media: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  centerColumn: {
    width: "100vw",
    height: "100vh",
    background: "black",
    color: "white",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "Arial, sans-serif",
    textAlign: "center",
    padding: "24px",
  },
  title: {
    margin: 0,
    marginBottom: "12px",
    fontSize: "32px",
  },
  message: {
    margin: 0,
    opacity: 0.9,
    fontSize: "18px",
  },
  status: (offline) => ({
    position: "absolute",
    top: 10,
    right: 10,
    background: offline ? "#dc2626" : "#16a34a",
    color: "white",
    padding: "6px 10px",
    borderRadius: "6px",
    fontSize: "12px",
    zIndex: 10,
    fontWeight: "bold",
  }),
  syncInfo: {
    position: "absolute",
    top: 10,
    left: 10,
    background: "rgba(0,0,0,0.6)",
    color: "white",
    padding: "6px 10px",
    borderRadius: "6px",
    fontSize: "12px",
    zIndex: 10,
  },
  warnInfo: {
    position: "absolute",
    left: "50%",
    bottom: 16,
    transform: "translateX(-50%)",
    background: "rgba(220, 38, 38, 0.9)",
    color: "white",
    padding: "8px 12px",
    borderRadius: "8px",
    fontSize: "12px",
    zIndex: 10,
    fontWeight: "bold",
  },
};