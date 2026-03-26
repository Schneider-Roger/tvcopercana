
import express from "express";
import db from "../config/db.js";
import authMiddleware from "../middlewares/authMiddleware.js";

const router = express.Router();

function apiResponse(res, { success, data = null, message = null, error = null }, status = 200) {
  return res.status(status).json({ success, data, message, error });
}

router.get("/", authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.execute(`SELECT id, nome, cidade, uf, ativo, criado_em, atualizado_em FROM unidades ORDER BY nome ASC`);
    return apiResponse(res, { success: true, data: rows });
  } catch (error) {
    return apiResponse(res, { success: false, error: "Erro ao listar unidades" }, 500);
  }
});

router.post("/", authMiddleware, async (req, res) => {
  try {
    const { nome, cidade, uf, ativo = 1 } = req.body;
    if (!nome || nome.trim() === "") {
      return apiResponse(res, { success: false, error: "Nome da unidade é obrigatório" }, 400);
    }
    const [result] = await db.execute(
      `INSERT INTO unidades (nome, cidade, uf, ativo) VALUES (?, ?, ?, ?)`,
      [nome.trim(), cidade ? cidade.trim() : null, uf ? uf.trim().toUpperCase() : null, ativo ? 1 : 0]
    );
    return apiResponse(res, { success: true, data: { id: result.insertId }, message: "Unidade criada com sucesso" }, 201);
  } catch (error) {
    return apiResponse(res, { success: false, error: "Erro ao criar unidade" }, 500);
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, cidade, uf, ativo } = req.body;

    const [result] = await db.execute(
      `
      UPDATE unidades
      SET
        nome = ?,
        cidade = ?,
        uf = ?,
        ativo = ?
      WHERE id = ?
      `,
      [
        nome,
        cidade || null,
        uf ? uf.toUpperCase() : null,
        ativo ? 1 : 0,
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Unidade não encontrada" });
    }

    return res.json({
      success: true,
      message: "Unidade atualizada"
    });

  } catch (error) {
    console.error("Erro ao atualizar unidade:", error);
    return res.status(500).json({ error: "Erro ao atualizar unidade" });
  }
});

export default router;