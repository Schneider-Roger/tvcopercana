import express from "express";
import upload from "../middlewares/upload.js";
import db from "../config/db.js";
import authMiddleware from "../middlewares/auth.js";
import { ok, created, error as fail } from "../utils/response.js";

const router = express.Router();


router.post("/upload", authMiddleware, (req, res) => {
  upload.single("arquivo")(req, res, async (err) => {
    try {
      if (err) {
  return fail(res, err.message || "Erro no upload do arquivo", 400);
}
if (!req.file) {
  return fail(res, "Arquivo não enviado", 400);
}
      const { nome, tipo, duracao } = req.body;
      const arquivo = "/uploads/" + req.file.filename;
      const sql = `INSERT INTO midias (nome, arquivo, tipo, duracao) VALUES (?, ?, ?, ?)`;
      await db.execute(sql, [nome, arquivo, tipo, duracao]);
      return created(res, null, "Mídia enviada com sucesso");
    } catch (error) {
      console.error("ERRO UPLOAD:", error);
      return fail(res, "Erro ao enviar mídia", 500);
    }
  });
});

router.get("/", authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.execute(`SELECT * FROM midias ORDER BY id DESC`);
    return ok(res, rows, "Mídias listadas com sucesso");
  } catch (error) {
    return fail(res, "Erro ao listar mídias", 500);
  }
});

export default router;