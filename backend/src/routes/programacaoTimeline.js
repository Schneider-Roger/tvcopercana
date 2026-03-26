import express from "express";
import db from "../config/db.js";

const router = express.Router();

/**
 * =========================================================
 * FUNÇÃO AUXILIAR
 * =========================================================
 */
function somarSegundosEmHora(hora, segundos) {
  const [h, m, s] = String(hora).split(":").map(Number);
  const total = h * 3600 + m * 60 + s + Number(segundos);

  const hh = Math.floor(total / 3600) % 24;
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;

  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

/**
 * =========================================================
 * LISTAR PROGRAMAÇÃO
 * GET /api/programacao-timeline
 * =========================================================
 */
router.get("/", async (req, res) => {
  try {
    const { tv_id, data } = req.query;

    if (!tv_id || !data) {
      return res.status(400).json({ error: "tv_id e data são obrigatórios" });
    }

    const [rows] = await db.query(
      `
      SELECT
        pt.*,
        t.nome AS template_nome
      FROM programacao_timeline_blocos pt
      JOIN templates t ON t.id = pt.template_id
      WHERE pt.tv_id = ?
        AND pt.data = ?
      ORDER BY pt.hora_inicio ASC
      `,
      [tv_id, data]
    );

    return res.json(rows);
  } catch (error) {
    console.error("Erro ao buscar programação timeline:", error);
    return res.status(500).json({ error: "Erro ao buscar programação" });
  }
});

/**
 * =========================================================
 * CRIAR BLOCO
 * POST /api/programacao-timeline
 * =========================================================
 */
router.post("/", async (req, res) => {
  try {
    const {
      tv_id,
      template_id,
      data,
      hora_inicio,
      duracao_minutos,
    } = req.body;

    if (!tv_id || !template_id || !data || !hora_inicio || !duracao_minutos) {
      return res.status(400).json({ error: "Dados obrigatórios faltando" });
    }

    // converter para segundos (apenas para cálculo)
    const duracao_segundos = Number(duracao_minutos) * 60;

    const hora_fim = somarSegundosEmHora(hora_inicio, duracao_segundos);

    // 🔒 verificar conflito
    const [conflitos] = await db.query(
      `
      SELECT id
      FROM programacao_timeline_blocos
      WHERE tv_id = ?
        AND data = ?
        AND (
          hora_inicio < ?
          AND hora_fim > ?
        )
      LIMIT 1
      `,
      [tv_id, data, hora_fim, hora_inicio]
    );

    if (conflitos.length > 0) {
      return res.status(400).json({ error: "Conflito de horário" });
    }

    // salvar em minutos
    const [result] = await db.query(
      `
      INSERT INTO programacao_timeline_blocos
      (
        tv_id,
        template_id,
        data,
        hora_inicio,
        hora_fim,
        duracao_minutos
      )
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [tv_id, template_id, data, hora_inicio, hora_fim, duracao_minutos]
    );

    return res.json({
      success: true,
      id: result.insertId,
    });
  } catch (error) {
    console.error("Erro ao salvar programação timeline:", error);
    return res.status(500).json({ error: "Erro ao salvar programação" });
  }
});

/**
 * =========================================================
 * ATUALIZAR BLOCO (MOVER / RESIZE)
 * PUT /api/programacao-timeline/:id
 * =========================================================
 */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { hora_inicio, duracao_minutos } = req.body;

    if (!hora_inicio) {
      return res.status(400).json({ error: "hora_inicio é obrigatória" });
    }

    const [[bloco]] = await db.query(
      `
      SELECT *
      FROM programacao_timeline_blocos
      WHERE id = ?
      LIMIT 1
      `,
      [id]
    );

    if (!bloco) {
      return res.status(404).json({ error: "Bloco não encontrado" });
    }

    // usa minutos novos ou mantém os antigos
    const minutos = Number(duracao_minutos) > 0
      ? Number(duracao_minutos)
      : Number(bloco.duracao_minutos);

    const duracao_segundos = minutos * 60;

    const hora_fim = somarSegundosEmHora(hora_inicio, duracao_segundos);

    // 🔒 verificar conflito
    const [conflitos] = await db.query(
      `
      SELECT id
      FROM programacao_timeline_blocos
      WHERE tv_id = ?
        AND data = ?
        AND id <> ?
        AND (
          hora_inicio < ?
          AND hora_fim > ?
        )
      LIMIT 1
      `,
      [bloco.tv_id, bloco.data, id, hora_fim, hora_inicio]
    );

    if (conflitos.length > 0) {
      return res.status(400).json({ error: "Conflito de horário" });
    }

    // salvar minutos
    await db.query(
      `
      UPDATE programacao_timeline_blocos
      SET
        hora_inicio = ?,
        hora_fim = ?,
        duracao_minutos = ?
      WHERE id = ?
      `,
      [hora_inicio, hora_fim, minutos, id]
    );

    return res.json({ success: true });
  } catch (error) {
    console.error("Erro ao atualizar bloco timeline:", error);
    return res.status(500).json({ error: "Erro ao atualizar bloco" });
  }
});

/**
 * =========================================================
 * REMOVER BLOCO
 * DELETE /api/programacao-timeline/:id
 * =========================================================
 */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      `
      DELETE FROM programacao_timeline_blocos
      WHERE id = ?
      `,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Bloco não encontrado" });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("Erro ao remover bloco timeline:", error);
    return res.status(500).json({ error: "Erro ao remover bloco" });
  }
});

export default router;