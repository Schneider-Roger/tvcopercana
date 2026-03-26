import express from "express";
import db from "../config/db.js";

const router = express.Router();

/*
====================================================
TEMPLATES
====================================================
Módulo responsável por gerenciar templates de exibição
(substitui conceito antigo de playlist)

Funcionalidades:

- CRUD de templates
- gerenciamento de itens do template
- clonagem de template
*/

/*
====================================================
LISTAR TEMPLATES
GET /api/templates
====================================================
*/
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
     SELECT 
  t.id,
  t.nome,
  t.descricao,
  t.tipo,
  t.status,
  t.versao_atual,
  t.criado_em,
  t.atualizado_em,
  COUNT(ti.id) AS total_itens,
  COALESCE(MAX(pd.tempo_segundos), 60) AS duracao_segundos
FROM templates t
LEFT JOIN template_itens ti ON ti.template_id = t.id
LEFT JOIN programacao_destinos pd ON pd.template_id = t.id
GROUP BY t.id
    `);

    res.json(rows);
  } catch (err) {
    console.error("Erro ao listar templates:", err);
    res.status(500).json({ erro: "Erro ao listar templates" });
  }
});

/*
====================================================
BUSCAR TEMPLATE POR ID
GET /api/templates/:id
====================================================
*/
router.get("/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const [[template]] = await db.query(
      "SELECT * FROM templates WHERE id = ?",
      [id]
    );

    if (!template) {
      return res.status(404).json({ erro: "Template não encontrado" });
    }

    const [itens] = await db.query(
  `
  SELECT
    ti.*,
   m.nome AS midia_nome,
m.arquivo AS midia_arquivo,
m.tipo AS midia_tipo
  FROM template_itens ti
  LEFT JOIN midias m ON m.id = ti.midia_id
  WHERE ti.template_id = ?
  ORDER BY ti.ordem ASC
  `,
  [id]
);

template.itens = itens.map((item) => {
  let config = {};

  try {
    // MySQL pode retornar config_json já como objeto (tipo JSON nativo)
    // ou como string — tratamos os dois casos
    if (item.config_json) {
      config = typeof item.config_json === "string"
        ? JSON.parse(item.config_json)
        : item.config_json;
    }
  } catch (error) {
    console.error("Erro ao parsear config_json do item", item.id, error);
    config = {};
  }

  console.log(`Item ${item.id}: config_json=`, item.config_json, "-> config=", config);

  return {
    ...item,
    x: config.x ?? 20,
    y: config.y ?? 20,
    width: config.width ?? 420,
    height: config.height ?? 260,
  };
});

    res.json(template);
  } catch (err) {
    console.error("Erro ao buscar template:", err);
    res.status(500).json({ erro: "Erro ao buscar template" });
  }
});

/*
====================================================
CRIAR TEMPLATE
POST /api/templates
====================================================
*/
router.post("/", async (req, res) => {
  const { nome, descricao, tipo } = req.body;

  if (!nome || String(nome).trim() === "") {
    return res.status(400).json({
      erro: "Nome do template é obrigatório"
    });
  }

  try {
    const [result] = await db.query(
      `
      INSERT INTO templates (nome, descricao, tipo)
      VALUES (?, ?, ?)
      `,
      [
        nome,
        descricao || null,
        tipo || "template"
      ]
    );

    res.json({
      message: "Template criado com sucesso",
      template_id: result.insertId
    });
  } catch (err) {
    console.error("Erro ao criar template:", err);
    res.status(500).json({ erro: "Erro ao criar template" });
  }
});


/*
====================================================
ATUALIZAR TEMPLATE
PUT /api/templates/:id
====================================================
*/
router.put("/:id", async (req, res) => {
  console.log("LAYOUT RECEBIDO:", req.body.layout);

  const { id } = req.params;
  const {
    nome,
    descricao,
    status,
    urgente,
    duracao_segundos,
    layout = [],
  } = req.body;

  try {
    if (urgente === 1) {
      await db.query(
        `
        UPDATE templates
        SET urgente = 0
        WHERE id != ?
        `,
        [id]
      );
    }

    await db.query(
      `
      UPDATE templates
      SET
        nome = ?,
        descricao = ?,
        status = COALESCE(?, status),
        urgente = COALESCE(?, urgente),
        duracao_segundos = COALESCE(?, duracao_segundos)
      WHERE id = ?
      `,
      [
        nome,
        descricao || null,
        status || null,
        urgente ?? null,
        duracao_segundos ?? null,
        id,
      ]
    );

    if (Array.isArray(layout) && layout.length > 0) {
      for (const item of layout) {
        const itemId = parseInt(item.id, 10);
        const templateId = parseInt(id, 10);
        const configJson = JSON.stringify({
          x: Number(item.x ?? 20),
          y: Number(item.y ?? 20),
          width: Number(item.width ?? 420),
          height: Number(item.height ?? 260),
        });
        console.log(`Salvando config item ${itemId} (template ${templateId}):`, configJson);
        const [result] = await db.query(
          `
          UPDATE template_itens
          SET config_json = ?
          WHERE id = ?
            AND template_id = ?
          `,
          [configJson, itemId, templateId]
        );
        console.log(`  -> affectedRows: ${result.affectedRows}`);
      }
    }

    res.json({ message: "Template atualizado" });
  } catch (err) {
    console.error("Erro ao atualizar template:", err);
    res.status(500).json({ erro: "Erro ao atualizar template" });
  }
});

/*
====================================================
DELETAR TEMPLATE
DELETE /api/templates/:id
====================================================
*/
router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  try {
    await db.query("DELETE FROM templates WHERE id = ?", [id]);

    res.json({ message: "Template removido" });
  } catch (err) {
    console.error("Erro ao remover template:", err);
    res.status(500).json({ erro: "Erro ao remover template" });
  }
});

/*
====================================================
ADICIONAR ITEM AO TEMPLATE
POST /api/templates/:id/items
====================================================
*/
router.post("/:id/items", async (req, res) => {
  
    console.log("BODY ITEM:", req.body);
  
    const { id } = req.params;

  const {
    midia_id,
    tipo_item,
    titulo,
    duracao_segundos,
    ordem,
  } = req.body;

  try {
    const [result] = await db.query(
      `
      INSERT INTO template_itens
      (template_id, midia_id, tipo_item, titulo, duracao_segundos, ordem)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [
        id,
        midia_id || null,
        tipo_item,
        titulo || null,
        duracao_segundos || 15,
        ordem || 0,
      ]
    );

    res.json({
      message: "Item adicionado",
      item_id: result.insertId,
    });
  } catch (err) {
    console.error("Erro ao adicionar item:", err);
    res.status(500).json({ erro: "Erro ao adicionar item" });
  }
});

/*
====================================================
EDITAR ITEM DO TEMPLATE
PUT /api/templates/:id/items/:itemId
====================================================
*/
router.put("/:id/items/:itemId", async (req, res) => {
  const { itemId } = req.params;

  const {
    titulo,
    duracao_segundos,
    ordem,
    ativo,
  } = req.body;

  try {
    await db.query(
      `
      UPDATE template_itens
      SET
        titulo = ?,
        duracao_segundos = ?,
        ordem = ?,
        ativo = ?
      WHERE id = ?
      `,
      [
        titulo,
        duracao_segundos,
        ordem,
        ativo,
        itemId,
      ]
    );

    res.json({ message: "Item atualizado" });
  } catch (err) {
    console.error("Erro ao atualizar item:", err);
    res.status(500).json({ erro: "Erro ao atualizar item" });
  }
});

/*
====================================================
REMOVER ITEM
DELETE /api/templates/:id/items/:itemId
====================================================
*/
router.delete("/:id/items/:itemId", async (req, res) => {
  const { itemId } = req.params;

  try {
    await db.query(
      "DELETE FROM template_itens WHERE id = ?",
      [itemId]
    );

    res.json({ message: "Item removido" });
  } catch (err) {
    console.error("Erro ao remover item:", err);
    res.status(500).json({ erro: "Erro ao remover item" });
  }
});

/*
====================================================
CLONAR TEMPLATE
POST /api/templates/:id/clone
====================================================
*/
router.post("/:id/clone", async (req, res) => {
  const { id } = req.params;

  try {
    const [[template]] = await db.query(
      "SELECT * FROM templates WHERE id = ?",
      [id]
    );

    if (!template) {
      return res.status(404).json({ erro: "Template não encontrado" });
    }

    const [novo] = await db.query(
      `
      INSERT INTO templates
      (nome, descricao, tipo, template_origem_id)
      VALUES (?, ?, ?, ?)
      `,
      [
        `Cópia de ${template.nome}`,
        template.descricao,
        template.tipo,
        template.id,
      ]
    );

    const novoTemplateId = novo.insertId;

    const [itens] = await db.query(
      "SELECT * FROM template_itens WHERE template_id = ?",
      [id]
    );

    for (const item of itens) {
      await db.query(
        `
        INSERT INTO template_itens
        (template_id, midia_id, tipo_item, titulo, duracao_segundos, ordem, ativo)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [
          novoTemplateId,
          item.midia_id,
          item.tipo_item,
          item.titulo,
          item.duracao_segundos,
          item.ordem,
          item.ativo,
        ]
      );
    }

    res.json({
      message: "Template clonado com sucesso",
      novo_template_id: novoTemplateId,
    });

  } catch (err) {
    console.error("Erro ao clonar template:", err);
    res.status(500).json({ erro: "Erro ao clonar template" });
  }
});

export default router;