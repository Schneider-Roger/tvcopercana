import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";

import routes from "./routes/index.js";
import tvRoutes from "./routes/tvs.js";   
import midiasRoutes from "./routes/midias.js";  
import unidadesRoutes from "./routes/unidades.js";
import departamentosRoutes from "./routes/departamentos.js";    
import gruposRoutes from "./routes/grupos.js";
import programacaoTimelineRoutes from "./routes/programacaoTimeline.js";  

import db from "./config/db.js";
import { errorHandler } from "./middlewares/errorHandler.js";

dotenv.config();

const app = express();

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : [];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origem não permitida pelo CORS"));
    },
    credentials: true,
  })
);

app.use(express.json());

// Serve uploads com verificação de existência
app.get("/uploads/:arquivo", async (req, res) => {
  try {
    const nomeArquivo = req.params.arquivo;

    // 🔒 valida no banco se existe
    const [rows] = await db.execute(
      `
      SELECT arquivo
      FROM midias
      WHERE arquivo LIKE ?
      LIMIT 1
      `,
      [`%/${nomeArquivo}`]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Arquivo não autorizado" });
    }

    const caminhoArquivo = path.resolve("uploads", nomeArquivo);

    // 🔒 valida existência física
    if (!fs.existsSync(caminhoArquivo)) {
      return res.status(404).json({ error: "Arquivo não encontrado" });
    }

    return res.sendFile(caminhoArquivo);

  } catch (error) {
    console.error("Erro ao servir arquivo:", error);
    return res.status(500).json({ error: "Erro ao carregar arquivo" });
  }
});

app.use("/api", routes);
app.use("/api/programacao-timeline", programacaoTimelineRoutes);
import bcrypt from "bcryptjs";

// 🔥 CRIAR SUPERADMIN AUTOMATICAMENTE
async function criarSuperAdmin() {
  try {
    const email = "admin@admin.com";

    const [rows] = await db.execute(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (rows.length > 0) {
      console.log("✔ Admin já existe");
      return;
    }

    const senhaHash = await bcrypt.hash("123456", 10);

    await db.execute(
  `
  INSERT INTO users (nome, email, senha_hash, perfil, ativo)
  VALUES (?, ?, ?, ?, ?)
  `,
  ["Super Admin", email, senhaHash, "admin", 1]
);

    console.log("🔥 Admin criado:");
    console.log("Email: admin@admin.com");
    console.log("Senha: 123456");

  } catch (error) {
    console.error("Erro ao criar admin:", error);
  }
}

// chama automaticamente
criarSuperAdmin();

// Middleware global de tratamento de erros
app.use(errorHandler);

export default app;