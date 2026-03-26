export function ok(res, data = null, message = "Sucesso") {
  return res.status(200).json({
    success: true,
    message,
    data,
  });
}

export function created(res, data = null, message = "Criado com sucesso") {
  return res.status(201).json({
    success: true,
    message,
    data,
  });
}

export function error(res, message = "Erro interno", status = 500) {
  return res.status(status).json({
    success: false,
    message,
  });
}