const multer = require('multer');
const { ApiError } = require('../utils');

// Image upload kept in memory (max 2 MB, images only), then handed to services/storage.js
module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
    ? cb(null, true) : cb(new ApiError(400, 'Only JPG, PNG or WEBP images are allowed'))),
}).single('image');
