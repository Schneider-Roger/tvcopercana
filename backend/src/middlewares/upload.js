import multer from "multer";
import path from "path";

// 📁 Tipos permitidos
const tiposPermitidos = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
];

// 🔒 Filtro de arquivo
function fileFilter(req, file, cb) {
  if (tiposPermitidos.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Tipo de arquivo não permitido"), false);
  }
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },

  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const nomeSeguro = Date.now() + "-" + Math.round(Math.random() * 1e9) + ext;
    cb(null, nomeSeguro);
  },
});

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
  },
});

export default upload;