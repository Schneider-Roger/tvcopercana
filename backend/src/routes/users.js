import express from "express";
import bcrypt from "bcryptjs";
import db from "../config/db.js";
import authMiddleware from "../middlewares/auth.js";
import authorize from "../middlewares/authorize.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", authorize("admin"), async (req, res) => {
  try {
    const { nome, email, senha, perfil, ativo = 1 } = req.body;

    if (!nome || !email || !senha || !perfil) {
      return res.status(400).json({ error: "Nome, email, senha e perfil são obrigatórios" });
    }

    const perfisValidos = ["admin", "operador_noc", "editor_conteudo", "visualizador"];

    if (!perfisValidos.includes(perfil)) {
      return res.status(400).json({ error: "Perfil inválido" });
    }

    const [existing] = await db.execute(
      `
      SELECT id
      FROM users
      WHERE email = ?
      LIMIT 1
      `,
      [email]
    );

    if (existing.length > 0) {
      return res.status(409).json({ error: "Já existe usuário com este email" });
    }

    const senha_hash = await bcrypt.hash(senha, 10);

    const [result] = await db.execute(
      `
      INSERT INTO users (nome, email, senha_hash, perfil, ativo)
      VALUES (?, ?, ?, ?, ?)
      `,
      [nome, email, senha_hash, perfil, ativo ? 1 : 0]
    );

    res.status(201).json({
      success: true,
      id: result.insertId
    });
  } catch (error) {
    console.error("Erro ao criar usuário:", error);
    res.status(500).json({ error: "Erro ao criar usuário" });
  }
});

router.get("/", authorize("admin"), async (req, res) => {
  try {
    const [rows] = await db.execute(
      `
      SELECT id, nome, email, perfil, ativo, created_at, updated_at
      FROM users
      ORDER BY id DESC
      `
    );

    res.json(rows);
  } catch (error) {
    console.error("Erro ao listar usuários:", error);
    res.status(500).json({ error: "Erro ao listar usuários" });
  }
});

router.put("/:id", authorize("admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, email, senha, perfil, ativo } = req.body;

    const [rows] = await db.execute(
      `
      SELECT id
      FROM users
      WHERE id = ?
      LIMIT 1
      `,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    if (email) {
      const [emailRows] = await db.execute(
        `
        SELECT id
        FROM users
        WHERE email = ?
          AND id <> ?
        LIMIT 1
        `,
        [email, id]
      );

      if (emailRows.length > 0) {
        return res.status(409).json({ error: "Já existe usuário com este email" });
      }
    }

    const campos = [];
    const valores = [];

    if (nome !== undefined) {
      campos.push("nome = ?");
      valores.push(nome);
    }

    if (email !== undefined) {
      campos.push("email = ?");
      valores.push(email);
    }

    if (perfil !== undefined) {
      const perfisValidos = ["admin", "operador_noc", "editor_conteudo", "visualizador"];

      if (!perfisValidos.includes(perfil)) {
        return res.status(400).json({ error: "Perfil inválido" });
      }

      campos.push("perfil = ?");
      valores.push(perfil);
    }

    if (ativo !== undefined) {
      campos.push("ativo = ?");
      valores.push(ativo ? 1 : 0);
    }

    if (senha !== undefined && senha !== "") {
      const senha_hash = await bcrypt.hash(senha, 10);
      campos.push("senha_hash = ?");
      valores.push(senha_hash);
    }

    if (campos.length === 0) {
      return res.status(400).json({ error: "Nenhum campo informado para atualização" });
    }

    valores.push(id);

    await db.execute(
      `
      UPDATE users
      SET ${campos.join(", ")}
      WHERE id = ?
      `,
      valores
    );

    res.json({ success: true });
  } catch (error) {
    console.error("Erro ao atualizar usuário:", error);
    res.status(500).json({ error: "Erro ao atualizar usuário" });
  }
});

router.delete("/:id", authorize("admin"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.execute(
      `
      SELECT id
      FROM users
      WHERE id = ?
      LIMIT 1
      `,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    await db.execute(
      `
      DELETE FROM users
      WHERE id = ?
      `,
      [id]
    );

    res.json({ success: true });
  } catch (error) {
    console.error("Erro ao excluir usuário:", error);
    res.status(500).json({ error: "Erro ao excluir usuário" });
  }
});

export default router;