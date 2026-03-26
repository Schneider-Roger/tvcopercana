import { Router } from "express";
import authRoutes from "./auth.js";
import usersRoutes from "./users.js";
import templatesRoutes from "./templates.js";
import { ok } from "../utils/response.js";
import tvRoutes from "./tvs.js";
import midiasRoutes from "./midias.js";
import unidadesRoutes from "./unidades.js";
import departamentosRoutes from "./departamentos.js";
import gruposRoutes from "./grupos.js";
import programacaoRoutes from "./programacao.js";
import programacaoTimelineRoutes from "./programacaoTimeline.js";

const router = Router();

router.get("/health", (req, res) => {
  return ok(res, { status: "ok" }, "API saudável");
});

router.get("/", (req, res) => {
  return ok(res, { message: "API TvCopercana 2.0 online" }, "API online");
});

router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/templates", templatesRoutes);
router.use("/tvs", tvRoutes);
router.use("/midias", midiasRoutes);
router.use("/unidades", unidadesRoutes);
router.use("/departamentos", departamentosRoutes);
router.use("/grupos", gruposRoutes);
router.use("/programacao", programacaoRoutes);
router.use("/programacao-timeline", programacaoTimelineRoutes);

export default router;