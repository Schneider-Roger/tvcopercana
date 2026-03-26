export function errorHandler(err, req, res, next) {
  console.error("Erro global:", err);

  return res.status(500).json({
    success: false,
    message: "Erro interno do servidor",
  });
}