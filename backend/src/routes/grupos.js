import express from "express";
import db from "../config/db.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        id,
        nome,
        descricao,
        ativo,
        criado_em,
        atualizado_em
      FROM grupos
      ORDER BY nome ASC
    `);

    return res.json({
      success: true,
      total: rows.length,
      grupos: rows
    });
  } catch (error) {
    console.error("Erro ao listar grupos:", error);
    return res.status(500).json({ error: "Erro ao listar grupos" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { nome, descricao, ativo = 1 } = req.body;

    if (!nome || nome.trim() === "") {
      return res.status(400).json({ error: "Nome do grupo é obrigatório" });
    }

    const [result] = await db.execute(
      `
      INSERT INTO grupos (nome, descricao, ativo)
      VALUES (?, ?, ?)
      `,
      [
        nome.trim(),
        descricao ? descricao.trim() : null,
        ativo ? 1 : 0
      ]
    );

    return res.status(201).json({
      success: true,
      id: result.insertId,
      message: "Grupo criado com sucesso"
    });
  } catch (error) {
    console.error("Erro ao criar grupo:", error);
    return res.status(500).json({ error: "Erro ao criar grupo" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, descricao, ativo } = req.body;

    const [result] = await db.execute(
      `
      UPDATE grupos
      SET
        nome = ?,
        descricao = ?,
        ativo = ?
      WHERE id = ?
      `,
      [
        nome,
        descricao || null,
        ativo ? 1 : 0,
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Grupo não encontrado" });
    }

    return res.json({
      success: true,
      message: "Grupo atualizado"
    });

  } catch (error) {
    console.error("Erro ao atualizar grupo:", error);
    return res.status(500).json({ error: "Erro ao atualizar grupo" });
  }
});

router.post("/:id/tvs", async (req, res) => {
  try {
    const { id } = req.params;
    const { tv_id } = req.body;

    if (!tv_id) {
      return res.status(400).json({ error: "tv_id é obrigatório" });
    }

    const [grupoRows] = await db.execute(
      "SELECT id FROM grupos WHERE id = ?",
      [id]
    );

    if (grupoRows.length === 0) {
      return res.status(404).json({ error: "Grupo não encontrado" });
    }

    const [tvRows] = await db.execute(
      "SELECT id FROM tvs WHERE id = ?",
      [tv_id]
    );

    if (tvRows.length === 0) {
      return res.status(404).json({ error: "TV não encontrada" });
    }

    await db.execute(
      `
      INSERT INTO grupo_tvs (grupo_id, tv_id)
      VALUES (?, ?)
      `,
      [id, tv_id]
    );

    return res.status(201).json({
      success: true,
      message: "TV vinculada ao grupo com sucesso"
    });
  } catch (error) {
    console.error("Erro ao vincular TV ao grupo:", error);
    return res.status(500).json({ error: "Erro ao vincular TV ao grupo" });
  }
});

router.delete("/:id/tvs/:tvId", async (req, res) => {
  try {
    const { id, tvId } = req.params;

    const [result] = await db.execute(
      `
      DELETE FROM grupo_tvs
      WHERE grupo_id = ?
        AND tv_id = ?
      `,
      [id, tvId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Vínculo entre grupo e TV não encontrado" });
    }

    return res.json({
      success: true,
      message: "TV removida do grupo com sucesso"
    });
  } catch (error) {
    console.error("Erro ao remover TV do grupo:", error);
    return res.status(500).json({ error: "Erro ao remover TV do grupo" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.execute(
      `
      DELETE FROM grupos
      WHERE id = ?
      `,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Grupo não encontrado" });
    }

    return res.json({
      success: true,
      message: "Grupo removido com sucesso"
    });
  } catch (error) {
    console.error("Erro ao remover grupo:", error);
    return res.status(500).json({ error: "Erro ao remover grupo" });
  }
});

export default router;