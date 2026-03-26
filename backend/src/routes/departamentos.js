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
      FROM departamentos
      ORDER BY nome ASC
    `);

    return res.json({
      success: true,
      total: rows.length,
      departamentos: rows
    });
  } catch (error) {
    console.error("Erro ao listar departamentos:", error);
    return res.status(500).json({ error: "Erro ao listar departamentos" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { nome, descricao, ativo = 1 } = req.body;

    if (!nome || nome.trim() === "") {
      return res.status(400).json({ error: "Nome do departamento é obrigatório" });
    }

    const [result] = await db.execute(
      `
      INSERT INTO departamentos (nome, descricao, ativo)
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
      message: "Departamento criado com sucesso"
    });
  } catch (error) {
    console.error("Erro ao criar departamento:", error);
    return res.status(500).json({ error: "Erro ao criar departamento" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, descricao, ativo } = req.body;

    const [result] = await db.execute(
      `
      UPDATE departamentos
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
      return res.status(404).json({ error: "Departamento não encontrado" });
    }

    return res.json({
      success: true,
      message: "Departamento atualizado"
    });

  } catch (error) {
    console.error("Erro ao atualizar departamento:", error);
    return res.status(500).json({ error: "Erro ao atualizar departamento" });
  }
});

export default router;