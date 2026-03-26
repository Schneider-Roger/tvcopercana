import express from "express";
import db from "../config/db.js";

const router = express.Router();

/**
 * =========================================================
 * SALVAR BLOCO
 * POST /api/programacao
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

    const [h, m, s] = hora_inicio.split(":").map(Number);
    const inicioSeg = h * 3600 + m * 60 + (s || 0);
    const fimSeg = inicioSeg + duracao_minutos * 60;

    const hora_fim = new Date(fimSeg * 1000).toISOString().substr(11, 8);

    // 🔒 conflito
    const [conflito] = await db.query(
      `
      SELECT id FROM programacao_timeline_blocos
      WHERE tv_id = ?
        AND data = ?
        AND (hora_inicio < ? AND hora_fim > ?)
      `,
      [tv_id, data, hora_fim, hora_inicio]
    );

    if (conflito.length > 0) {
      return res.status(400).json({ error: "Conflito de horário" });
    }

    await db.query(
      `
      INSERT INTO programacao_timeline_blocos
        (tv_id, template_id, data, hora_inicio, hora_fim, duracao_minutos)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [tv_id, template_id, data, hora_inicio, hora_fim, duracao_minutos]
    );

    return res.json({ success: true });
  } catch (error) {
    console.error("Erro ao salvar programação:", error);
    return res.status(500).json({ error: "Erro ao salvar programação" });
  }
});

/**
 * =========================================================
 * LISTAR REGRAS POR TEMPLATE
 * GET /api/programacao/template/:templateId
 * =========================================================
 */
router.get("/template/:templateId", async (req, res) => {
  try {
    const { templateId } = req.params;

    const [rows] = await db.query(
      `
      SELECT pd.*, t.nome AS template_nome
      FROM programacao_destinos pd
      JOIN templates t ON t.id = pd.template_id
      WHERE pd.template_id = ?
      ORDER BY pd.id ASC
      `,
      [templateId]
    );

    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Erro ao buscar regras do template:", error);
    return res.status(500).json({ error: "Erro ao buscar regras" });
  }
});

/**
 * =========================================================
 * LISTAR PROGRAMAÇÃO POR TV E DATA
 * GET /api/programacao?tv_id=&data=
 * =========================================================
 */
router.get("/", async (req, res) => {
  try {
    const { tv_id, data } = req.query;

    const [rows] = await db.query(
      `
      SELECT pt.*, t.nome AS template_nome
      FROM programacao_timeline_blocos pt
      JOIN templates t ON t.id = pt.template_id
      WHERE pt.tv_id = ?
        AND pt.data = ?
      ORDER BY pt.hora_inicio
      `,
      [tv_id, data]
    );

    return res.json(rows);
  } catch (error) {
    console.error("Erro ao buscar programação:", error);
    return res.status(500).json({ error: "Erro ao buscar programação" });
  }
});

/**
 * =========================================================
 * EXCLUIR REGRA
 * DELETE /api/programacao/:id
 * =========================================================
 */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      `DELETE FROM programacao_destinos WHERE id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Regra não encontrada" });
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("Erro ao excluir regra:", error);
    return res.status(500).json({ error: "Erro ao excluir regra" });
  }
});

export default router;