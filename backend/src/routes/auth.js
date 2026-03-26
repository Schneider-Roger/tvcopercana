import express from "express";
import bcrypt from "bcryptjs";
import db from "../config/db.js";
import authMiddleware from "../middlewares/auth.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken
} from "../utils/jwt.js";

const router = express.Router();

/**
 * =========================
 * LOGIN
 * =========================
 */
router.post("/login", async (req, res) => {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({
        success: false,
        error: "Email e senha são obrigatórios"
      });
    }

    const [rows] = await db.execute(
      `
      SELECT id, nome, email, senha_hash, perfil, ativo
      FROM users
      WHERE email = ?
      LIMIT 1
      `,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: "Credenciais inválidas"
      });
    }

    const user = rows[0];

    if (!user.ativo) {
      return res.status(403).json({
        success: false,
        error: "Usuário inativo"
      });
    }

    const senhaOk = await bcrypt.compare(senha, user.senha_hash);

    if (!senhaOk) {
      return res.status(401).json({
        success: false,
        error: "Credenciais inválidas"
      });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    await db.execute(
      `
      UPDATE users
      SET refresh_token = ?
      WHERE id = ?
      `,
      [refreshToken, user.id]
    );

    return res.json({
      success: true,
      message: "Login realizado com sucesso",
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          nome: user.nome,
          email: user.email,
          perfil: user.perfil
        }
      }
    });

  } catch (error) {
    console.error("Erro no login:", error);
    return res.status(500).json({
      success: false,
      error: "Erro ao realizar login"
    });
  }
});

/**
 * =========================
 * LOGOUT
 * =========================
 */
router.post("/logout", authMiddleware, async (req, res) => {
  try {
    await db.execute(
      `
      UPDATE users
      SET refresh_token = NULL
      WHERE id = ?
      `,
      [req.user.id]
    );

    return res.json({
      success: true,
      message: "Logout realizado com sucesso"
    });

  } catch (error) {
    console.error("Erro no logout:", error);
    return res.status(500).json({
      success: false,
      error: "Erro ao realizar logout"
    });
  }
});

/**
 * =========================
 * REFRESH TOKEN
 * =========================
 */
router.post("/refresh", async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: "Refresh token é obrigatório"
      });
    }

    const decoded = verifyRefreshToken(refreshToken);

    const [rows] = await db.execute(
      `
      SELECT id, nome, email, perfil, ativo, refresh_token
      FROM users
      WHERE id = ?
      LIMIT 1
      `,
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: "Usuário não encontrado"
      });
    }

    const user = rows[0];

    if (!user.ativo) {
      return res.status(403).json({
        success: false,
        error: "Usuário inativo"
      });
    }

    if (!user.refresh_token || user.refresh_token !== refreshToken) {
      return res.status(401).json({
        success: false,
        error: "Refresh token inválido"
      });
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    await db.execute(
      `
      UPDATE users
      SET refresh_token = ?
      WHERE id = ?
      `,
      [newRefreshToken, user.id]
    );

    return res.json({
      success: true,
      message: "Token renovado com sucesso",
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      }
    });

  } catch (error) {
    console.error("Erro no refresh:", error);
    return res.status(401).json({
      success: false,
      error: "Refresh token inválido ou expirado"
    });
  }
});

/**
 * =========================
 * USUÁRIO LOGADO
 * =========================
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `
      SELECT id, nome, email, perfil, ativo, created_at, updated_at
      FROM users
      WHERE id = ?
      LIMIT 1
      `,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Usuário não encontrado"
      });
    }

    return res.json({
      success: true,
      data: rows[0]
    });

  } catch (error) {
    console.error("Erro ao buscar usuário:", error);
    return res.status(500).json({
      success: false,
      error: "Erro ao buscar dados do usuário"
    });
  }
});

export default router;