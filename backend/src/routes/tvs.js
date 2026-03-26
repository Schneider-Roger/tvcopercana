import express from "express";
import db from "../config/db.js";
import crypto from "crypto";
import authMiddleware from "../middlewares/authMiddleware.js";
import { ok, created, error as fail } from "../utils/response.js";

const router = express.Router();

/**
 * =========================================================
 * TVS - ROTAS PRINCIPAIS
 * =========================================================
 * IMPORTANTE:
 * As rotas mais específicas precisam vir antes das rotas
 * genéricas com /:id, senão o Express interpreta errado.
 * Exemplo:
 * /organizacao pode virar /:id com id = "organizacao"
 * =========================================================
 */

/**
 * =========================================================
 * CRIAR TV
 * POST /api/tvs
 * =========================================================
 */
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { nome, status, unidade_id, departamento_id } = req.body;

    if (!nome || nome.trim() === "") {
      return fail(res, "Nome da TV é obrigatório", 400);
    }

    if (unidade_id) {
      const [u] = await db.execute(
        "SELECT id FROM unidades WHERE id = ? LIMIT 1",
        [unidade_id]
      );

      if (u.length === 0) {
        return fail(res, "Unidade inválida", 400);
      }
    }

    if (departamento_id) {
      const [d] = await db.execute(
        "SELECT id FROM departamentos WHERE id = ? LIMIT 1",
        [departamento_id]
      );

      if (d.length === 0) {
        return fail(res, "Departamento inválido", 400);
      }
    }

    const novoToken = crypto.randomBytes(32).toString("hex");

    const codigoAtivacao = `${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const statusNormalizado = (status || "offline").toLowerCase();

    const sql = `
      INSERT INTO tvs (
        nome,
        status,
        token_unico,
        codigo_ativacao,
        unidade_id,
        departamento_id
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    const [result] = await db.execute(sql, [
      nome.trim(),
      statusNormalizado,
      novoToken,
      codigoAtivacao,
      unidade_id || null,
      departamento_id || null,
    ]);

    return created(
      res,
      {
        id: result.insertId,
        token_unico: novoToken,
        codigo_ativacao: codigoAtivacao,
      },
      "TV criada com sucesso"
    );
  } catch (error) {
    console.error("Erro ao salvar TV:", error);
    return fail(res, "Erro ao salvar TV", 500);
  }
});

/**
 * =========================================================
 * LISTAR TVs
 * GET /api/tvs
 * =========================================================
 */
router.get("/", authMiddleware, async (req, res) => {
  try {
    const sql = `
      SELECT
        id,
        nome,
        local,
        status,
        token_unico,
        codigo_ativacao,
        ultimo_heartbeat,
        unidade_id,
        departamento_id,
        resolucao,
        orientacao,
        ativo,
        bloqueada
      FROM tvs
      ORDER BY id DESC
    `;

    const [rows] = await db.execute(sql);

    return ok(res, rows, "TVs listadas com sucesso");
  } catch (error) {
    console.error("Erro ao buscar TVs:", error);
    return fail(res, "Erro ao buscar TVs", 500);
  }
});

/**
 * =========================================================
 * HEARTBEAT ANTIGO POR TOKEN
 * POST /api/tvs/heartbeat/:token
 * =========================================================
 * Mantido para compatibilidade com o player atual.
 */
router.post("/heartbeat/:token", async (req, res) => {
  try {
    const { token } = req.params;

    const sql = `
      UPDATE tvs
      SET
        ultimo_heartbeat = NOW(),
        status = 'online'
      WHERE token_unico = ?
    `;

    const [result] = await db.execute(sql, [token]);

    if (result.affectedRows === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    return ok(res, null, "Heartbeat registrado com sucesso");
  } catch (error) {
    console.error("Erro no heartbeat:", error);
    return fail(res, "Erro ao registrar heartbeat", 500);
  }
});

/**
 * =========================================================
 * ENVIAR COMANDO PARA TV
 * POST /api/tvs/comando/:id
 * =========================================================
 */
router.post("/comando/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { comando } = req.body;

    const sql = `
      INSERT INTO tv_comandos (tv_id, comando)
      VALUES (?, ?)
    `;

    await db.execute(sql, [id, comando]);

    return ok(res, null, "Comando enviado com sucesso");
  } catch (error) {
    console.error("Erro ao enviar comando:", error);
    return fail(res, "Erro ao enviar comando para TV", 500);
  }
});

/**
 * =========================================================
 * PLAYER BUSCA COMANDO PENDENTE
 * GET /api/tvs/comando/player/:token
 * =========================================================
 */
router.get("/comando/player/:token", async (req, res) => {
  try {
    const { token } = req.params;

    const [tvRows] = await db.execute(
      `
      SELECT id
      FROM tvs
      WHERE token_unico = ?
      LIMIT 1
      `,
      [token]
    );

    if (tvRows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    const tvId = tvRows[0].id;

    const [cmdRows] = await db.execute(
      `
      SELECT id, comando
      FROM tv_comandos
      WHERE tv_id = ?
        AND executado = 0
      ORDER BY id ASC
      LIMIT 1
      `,
      [tvId]
    );

    if (cmdRows.length === 0) {
      return ok(res, { comando: null }, "Nenhum comando pendente");
    }

    return ok(res, cmdRows[0], "Comando pendente encontrado");
  } catch (error) {
    console.error("Erro ao buscar comando:", error);
    return fail(res, "Erro ao buscar comando da TV", 500);
  }
});

/**
 * =========================================================
 * MARCAR COMANDO COMO EXECUTADO
 * POST /api/tvs/comando/executado/:id
 * =========================================================
 */
router.post("/comando/executado/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.execute(
      `
      UPDATE tv_comandos
      SET executado = 1,
          executado_em = NOW()
      WHERE id = ?
      `,
      [id]
    );

    return ok(res, null, "Comando marcado como executado");
  } catch (error) {
    console.error("Erro ao marcar comando como executado:", error);
    return fail(res, "Erro ao finalizar comando", 500);
  }
});

/**
 * =========================================================
 * NOC - LISTAR TVs ONLINE
 * GET /api/tvs/status/online
 * =========================================================
 */
router.get("/status/online", async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        id,
        nome,
        local,
        status,
        ativo,
        bloqueada,
        resolucao,
        versao_player,
        ultimo_heartbeat
      FROM tvs
      WHERE ativo = 1
        AND bloqueada = 0
        AND status = 'online'
      ORDER BY nome ASC
    `);

    return ok(
      res,
      {
        total: rows.length,
        tvs: rows,
      },
      "TVs online listadas com sucesso"
    );
  } catch (error) {
    console.error("Erro ao listar TVs online:", error);
    return fail(res, "Erro ao listar TVs online", 500);
  }
});

/**
 * =========================================================
 * NOC - LISTAR TVs OFFLINE
 * GET /api/tvs/status/offline
 * =========================================================
 */
router.get("/status/offline", async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        id,
        nome,
        local,
        status,
        ativo,
        bloqueada,
        resolucao,
        versao_player,
        ultimo_heartbeat
      FROM tvs
      WHERE ativo = 1
        AND status != 'online'
      ORDER BY nome ASC
    `);

    return ok(
      res,
      {
        total: rows.length,
        tvs: rows,
      },
      "TVs offline listadas com sucesso"
    );
  } catch (error) {
    console.error("Erro ao listar TVs offline:", error);
    return fail(res, "Erro ao listar TVs offline", 500);
  }
});

/**
 * =========================================================
 * NOC - OVERVIEW
 * GET /api/tvs/noc/overview
 * =========================================================
 */
router.get("/noc/overview", async (req, res) => {
  try {
    const [totalRows] = await db.execute(`
      SELECT COUNT(*) AS total_tvs
      FROM tvs
    `);

    const [onlineRows] = await db.execute(`
      SELECT COUNT(*) AS online
      FROM tvs
      WHERE ativo = 1
        AND bloqueada = 0
        AND status = 'online'
    `);

    const [offlineRows] = await db.execute(`
      SELECT COUNT(*) AS offline
      FROM tvs
      WHERE ativo = 1
        AND status != 'online'
    `);

    const [inativasRows] = await db.execute(`
      SELECT COUNT(*) AS inativas
      FROM tvs
      WHERE ativo = 0
         OR status = 'inativo'
    `);

    return ok(
      res,
      {
        total_tvs: totalRows[0].total_tvs,
        online: onlineRows[0].online,
        offline: offlineRows[0].offline,
        inativas: inativasRows[0].inativas,
      },
      "Overview do NOC carregado com sucesso"
    );
  } catch (error) {
    console.error("Erro ao carregar overview do NOC:", error);
    return fail(res, "Erro ao carregar overview do NOC", 500);
  }
});

/**
 * =========================================================
 * LISTAR TVs COM ORGANIZAÇÃO
 * GET /api/tvs/organizacao
 * =========================================================
 */
router.get("/organizacao", async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        t.id,
        t.nome,
        t.local,
        t.status,
        t.ativo,
        t.bloqueada,
        t.unidade_id,
        u.nome AS unidade_nome,
        t.departamento_id,
        d.nome AS departamento_nome,
        t.resolucao,
        t.orientacao,
        t.ultimo_heartbeat
      FROM tvs t
      LEFT JOIN unidades u ON u.id = t.unidade_id
      LEFT JOIN departamentos d ON d.id = t.departamento_id
      ORDER BY t.nome ASC
    `);

    return ok(
      res,
      {
        total: rows.length,
        tvs: rows,
      },
      "TVs com organização listadas com sucesso"
    );
  } catch (error) {
    console.error("Erro ao listar TVs com organização:", error);
    return fail(res, "Erro ao listar TVs com organização", 500);
  }
});

/**
 * =========================================================
 * GERAR NOVO TOKEN
 * POST /api/tvs/:id/generate-token
 * =========================================================
 */
router.post("/:id/generate-token", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.execute("SELECT id FROM tvs WHERE id = ?", [id]);

    if (rows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    const novoToken = crypto.randomBytes(32).toString("hex");

    await db.execute("UPDATE tvs SET token_unico = ? WHERE id = ?", [
      novoToken,
      id,
    ]);

    return ok(
      res,
      { token_unico: novoToken },
      "Novo token gerado com sucesso"
    );
  } catch (error) {
    console.error("Erro ao gerar novo token da TV:", error);
    return fail(res, "Erro ao gerar token", 500);
  }
});

/**
 * =========================================================
 * ATIVAR TV POR CÓDIGO
 * POST /api/tvs/activate-by-code
 * =========================================================
 */
router.post("/activate-by-code", async (req, res) => {
  try {
    const { codigo_ativacao } = req.body;

    if (!codigo_ativacao || codigo_ativacao.trim() === "") {
      return fail(res, "Código de ativação é obrigatório", 400);
    }

    const [rows] = await db.execute(
      `
      SELECT id, nome, codigo_ativacao, ativo, bloqueada
      FROM tvs
      WHERE codigo_ativacao = ?
      LIMIT 1
      `,
      [codigo_ativacao.trim().toUpperCase()]
    );

    if (rows.length === 0) {
      return fail(res, "Código de ativação inválido", 404);
    }

    const tv = rows[0];

    await db.execute(
      `
      UPDATE tvs
      SET ativo = 1,
          bloqueada = 0,
          status = 'offline'
      WHERE id = ?
      `,
      [tv.id]
    );

    return ok(
      res,
      {
        tv: {
          id: tv.id,
          nome: tv.nome,
        },
      },
      "TV ativada com sucesso"
    );
  } catch (error) {
    console.error("Erro ao ativar TV por código:", error);
    return fail(res, "Erro ao ativar TV", 500);
  }
});

/**
 * =========================================================
 * ATIVAR TV
 * POST /api/tvs/:id/activate
 * =========================================================
 */
router.post("/:id/activate", async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.execute("SELECT id FROM tvs WHERE id = ?", [id]);

    if (rows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    await db.execute(
      `
      UPDATE tvs
      SET ativo = 1,
          bloqueada = 0,
          status = 'offline'
      WHERE id = ?
      `,
      [id]
    );

    return ok(res, null, "TV ativada com sucesso");
  } catch (error) {
    console.error("Erro ao ativar TV:", error);
    return fail(res, "Erro ao ativar TV", 500);
  }
});

/**
 * =========================================================
 * HEARTBEAT NOVO POR ID
 * POST /api/tvs/:id/ping
 * =========================================================
 */
router.post("/:id/ping", async (req, res) => {
  try {
    const { id } = req.params;
    const { versao_player, ip_local, mac_address, resolucao } = req.body;

    const [rows] = await db.execute("SELECT id FROM tvs WHERE id = ?", [id]);

    if (rows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    await db.execute(
      `
      UPDATE tvs
      SET
        ultimo_heartbeat = NOW(),
        versao_player = ?,
        ip_local = ?,
        mac_address = ?,
        resolucao = ?,
        status = 'online'
      WHERE id = ?
      `,
      [
        versao_player || null,
        ip_local || null,
        mac_address || null,
        resolucao || null,
        id,
      ]
    );

    return ok(res, null, "Heartbeat recebido");
  } catch (error) {
    console.error("Erro no ping da TV:", error);
    return fail(res, "Erro no ping da TV", 500);
  }
});

/**
 * =========================================================
 * DESATIVAR TV
 * POST /api/tvs/:id/deactivate
 * =========================================================
 */
router.post("/:id/deactivate", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.execute("SELECT id FROM tvs WHERE id = ?", [id]);

    if (rows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    await db.execute(
      `
      UPDATE tvs
      SET ativo = 0,
          bloqueada = 1,
          status = 'inativo'
      WHERE id = ?
      `,
      [id]
    );

    return ok(res, null, "TV desativada com sucesso");
  } catch (error) {
    console.error("Erro ao desativar TV:", error);
    return fail(res, "Erro ao desativar TV", 500);
  }
});

/**
 * =========================================================
 * STATUS DETALHADO DA TV
 * GET /api/tvs/:id/status
 * =========================================================
 */
router.get("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.execute(
      `
      SELECT
        id,
        nome,
        status,
        ativo,
        bloqueada,
        resolucao,
        versao_player,
        ultimo_heartbeat
      FROM tvs
      WHERE id = ?
      `,
      [id]
    );

    if (rows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    return ok(res, { tv: rows[0] }, "Status da TV carregado com sucesso");
  } catch (error) {
    console.error("Erro ao consultar status da TV:", error);
    return fail(res, "Erro ao consultar status da TV", 500);
  }
});

/**
 * =========================================================
 * ATUALIZAR CONFIGURAÇÕES DA TV
 * PATCH /api/tvs/:id/settings
 * =========================================================
 */
router.patch("/:id/settings", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { unidade_id, departamento_id, resolucao, orientacao } = req.body;

    const [result] = await db.execute(
      `
      UPDATE tvs
      SET
        unidade_id = ?,
        departamento_id = ?,
        resolucao = ?,
        orientacao = ?
      WHERE id = ?
      `,
      [
        unidade_id || null,
        departamento_id || null,
        resolucao || "1920x1080",
        orientacao || "landscape",
        id,
      ]
    );

    if (result.affectedRows === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    return ok(res, null, "Configurações da TV atualizadas");
  } catch (error) {
    console.error("Erro ao atualizar configurações da TV:", error);
    return fail(res, "Erro ao atualizar TV", 500);
  }
});

/**
 * =========================================================
 * BUSCAR PLAYLIST DA TV
 * GET /api/tvs/:id/playlist
 * =========================================================
 */
router.get("/:id/playlist", async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `
      SELECT
        ps.id,
        m.id AS midia_id,
        m.nome,
        m.tipo,
        m.arquivo AS url,
        COALESCE(ps.duracao, m.duracao, 10) AS duracao,
        ps.ordem
      FROM playlist_slides ps
      INNER JOIN midias m ON m.id = ps.midia_id
      WHERE ps.tv_id = ?
        AND ps.ativo = 1
        AND m.ativo = 1
      ORDER BY ps.ordem ASC, ps.id ASC
    `;

    const [rows] = await db.execute(sql, [id]);

    return ok(res, rows, "Playlist da TV carregada com sucesso");
  } catch (error) {
    console.error("Erro ao buscar playlist da TV:", error);
    return fail(res, "Erro ao buscar playlist da TV", 500);
  }
});

/**
 * =========================================================
 * SALVAR PLAYLIST DA TV
 * POST /api/tvs/:id/playlist
 * =========================================================
 */
router.post("/:id/playlist", async (req, res) => {
  try {
    const { id } = req.params;
    const { itens } = req.body;

    if (!Array.isArray(itens)) {
      return fail(res, "Lista de itens inválida", 400);
    }

    await db.execute("DELETE FROM playlist_slides WHERE tv_id = ?", [id]);

    for (let i = 0; i < itens.length; i += 1) {
      const item = itens[i];

      await db.execute(
        `
        INSERT INTO playlist_slides
        (tv_id, midia_id, ordem)
        VALUES (?, ?, ?)
        `,
        [id, item.id, i + 1]
      );
    }

    return ok(res, null, "Playlist salva com sucesso");
  } catch (error) {
    console.error("Erro ao salvar playlist:", error);
    return fail(res, "Erro ao salvar playlist", 500);
  }
});

/**
 * =========================================================
 * BUSCAR TV POR ID
 * GET /api/tvs/:id
 * =========================================================
 */
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.execute(
      `
      SELECT
        id,
        nome,
        local,
        status,
        token_unico,
        codigo_ativacao,
        ultimo_heartbeat,
        unidade_id,
        departamento_id,
        resolucao,
        orientacao,
        ativo,
        bloqueada
      FROM tvs
      WHERE id = ?
      LIMIT 1
      `,
      [id]
    );

    if (rows.length === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    return ok(res, rows[0], "TV carregada com sucesso");
  } catch (error) {
    console.error("Erro ao buscar TV:", error);
    return fail(res, "Erro ao buscar TV", 500);
  }
});

/**
 * =========================================================
 * ATUALIZAR TV
 * PUT /api/tvs/:id
 * =========================================================
 */
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, status, unidade_id, departamento_id } = req.body;

    if (!nome || nome.trim() === "") {
      return fail(res, "Nome da TV é obrigatório", 400);
    }

    if (unidade_id) {
      const [u] = await db.execute(
        "SELECT id FROM unidades WHERE id = ? LIMIT 1",
        [unidade_id]
      );

      if (u.length === 0) {
        return fail(res, "Unidade inválida", 400);
      }
    }

    if (departamento_id) {
      const [d] = await db.execute(
        "SELECT id FROM departamentos WHERE id = ? LIMIT 1",
        [departamento_id]
      );

      if (d.length === 0) {
        return fail(res, "Departamento inválido", 400);
      }
    }

    const statusNormalizado = (status || "offline").toLowerCase();

    const [result] = await db.execute(
      `
      UPDATE tvs
      SET
        nome = ?,
        status = ?,
        unidade_id = ?,
        departamento_id = ?
      WHERE id = ?
      `,
      [
        nome.trim(),
        statusNormalizado,
        unidade_id || null,
        departamento_id || null,
        id,
      ]
    );

    if (result.affectedRows === 0) {
      return fail(res, "TV não encontrada", 404);
    }

    return ok(res, null, "TV atualizada com sucesso");
  } catch (error) {
    console.error("Erro ao atualizar TV:", error);
    return fail(res, "Erro ao atualizar TV", 500);
  }
});

/**
 * =========================================================
 * DELETAR TV
 * DELETE /api/tvs/:id
 * =========================================================
 */
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    await db.execute(
      `
      DELETE FROM tvs
      WHERE id = ?
      `,
      [id]
    );

    return ok(res, null, "TV deletada com sucesso");
  } catch (error) {
    console.error("Erro ao deletar TV:", error);
    return fail(res, "Erro ao deletar TV", 500);
  }
});

/*
====================================================
PLAYER - BUSCAR TEMPLATE DA TV
GET /api/tvs/player/:token
====================================================
*/
router.get("/player/:token", async (req, res) => {
  try {
    const { token } = req.params;

    if (!token || token.trim() === "" || token === "undefined") {
      return fail(res, "Token da TV não informado", 401);
    }

    // 1) Buscar TV pelo token
    const [[tv]] = await db.query(
      `
      SELECT *
      FROM tvs
      WHERE token_unico = ?
      LIMIT 1
      `,
      [token]
    );

    if (!tv) {
      return fail(res, "Token da TV inválido", 401);
    }

    if (!tv.ativo) {
      return fail(res, "TV inativa", 403);
    }

    if (tv.bloqueada) {
      return fail(res, "TV bloqueada", 403);
    }

    // 2) Buscar template urgente, se existir
    const [urgentes] = await db.query(
      `
      SELECT *
      FROM templates
      WHERE urgente = 1
      ORDER BY atualizado_em DESC
      LIMIT 1
      `
    );

    if (urgentes.length > 0) {
      const templateUrgente = urgentes[0];

      const [itensUrgente] = await db.query(
        `
        SELECT
          ti.*,
          m.nome AS midia_nome,
          m.arquivo AS midia_arquivo,
          m.tipo AS midia_tipo,
          m.duracao AS midia_duracao
        FROM template_itens ti
        LEFT JOIN midias m ON m.id = ti.midia_id
        WHERE ti.template_id = ?
          AND ti.ativo = 1
        ORDER BY ti.ordem ASC
        `,
        [templateUrgente.id]
      );

      return ok(
        res,
        {
          tv,
          template: {
            ...templateUrgente,
            itens: itensUrgente,
          },
          urgente: true,
        },
        "Template urgente carregado com sucesso"
      );
    }

    // 3) Buscar regras de programação
    const [regras] = await db.query(
      `
      SELECT *
      FROM programacao_destinos
      WHERE ativo = 1
      ORDER BY id DESC
      `
    );

    const regrasIncluir = regras.filter((r) => r.modo === "incluir");
    const regrasExcluir = regras.filter((r) => r.modo === "excluir");

    function matchRegra(regra) {
      if (regra.tipo_destino === "global") return true;
      if (regra.tipo_destino === "tv")
        return Number(regra.destino_id) === Number(tv.id);
      if (regra.tipo_destino === "departamento")
        return Number(regra.destino_id) === Number(tv.departamento_id);
      if (regra.tipo_destino === "unidade")
        return Number(regra.destino_id) === Number(tv.unidade_id);
      return false;
    }

    function prioridadeTipo(tipo) {
      if (tipo === "tv") return 4;
      if (tipo === "departamento") return 3;
      if (tipo === "unidade") return 2;
      if (tipo === "global") return 1;
      return 0;
    }

    const candidatas = regrasIncluir
      .filter((r) => matchRegra(r))
      .sort((a, b) => {
        const prioridade =
          prioridadeTipo(b.tipo_destino) - prioridadeTipo(a.tipo_destino);

        if (prioridade !== 0) return prioridade;
        return b.id - a.id;
      });

    let regraValida = null;

    for (const regra of candidatas) {
      const bloqueado = regrasExcluir.some(
        (r) =>
          Number(r.template_id) === Number(regra.template_id) && matchRegra(r)
      );

      if (!bloqueado) {
        regraValida = regra;
        break;
      }
    }

    if (!regraValida) {
      return ok(
        res,
        {
          tv,
          template: null,
        },
        "Sem programação disponível"
      );
    }

    // 4) Buscar template da regra
    const [[templateEncontrado]] = await db.query(
      `
      SELECT *
      FROM templates
      WHERE id = ?
      LIMIT 1
      `,
      [regraValida.template_id]
    );

    if (!templateEncontrado) {
      return ok(
        res,
        {
          tv,
          template: null,
        },
        "Template não encontrado"
      );
    }

    // 5) Buscar itens do template
    const [itens] = await db.query(
      `
      SELECT
        ti.*,
        m.nome AS midia_nome,
        m.arquivo AS midia_arquivo,
        m.tipo AS midia_tipo,
        m.duracao AS midia_duracao
      FROM template_itens ti
      LEFT JOIN midias m ON m.id = ti.midia_id
      WHERE ti.template_id = ?
        AND ti.ativo = 1
      ORDER BY ti.ordem ASC
      `,
      [templateEncontrado.id]
    );

    return ok(
      res,
      {
        tv,
        template: {
          ...templateEncontrado,
          itens,
        },
      },
      "Player carregado com sucesso"
    );
  } catch (error) {
    console.error("Erro no player:", error);
    return fail(res, "Erro ao carregar player", 500);
  }
});

/*
====================================================
VINCULAR TEMPLATE NA TV
PUT /api/tvs/:id/template
====================================================
*/
router.put("/:id/template", async (req, res) => {
  try {
    const { id } = req.params;
    const { template_id } = req.body;

    await db.query(
      `
      UPDATE tvs
      SET template_id = ?
      WHERE id = ?
      `,
      [template_id, id]
    );

    return ok(res, null, "Template vinculado à TV com sucesso");
  } catch (error) {
    console.error("Erro ao vincular template:", error);
    return fail(res, "Erro ao vincular template", 500);
  }
});

export default router;