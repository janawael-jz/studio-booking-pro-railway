// Image storage. Uses Cloudinary (cloud) when CLOUDINARY_URL is set, otherwise saves to /uploads on disk.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Check the real file signature ("magic bytes"), not just the declared type
function looksLikeImage(buf, mime) {
  if (mime === 'image/png') return buf.slice(0, 4).toString('hex') === '89504e47';
  if (mime === 'image/jpeg') return buf.slice(0, 3).toString('hex') === 'ffd8ff';
  if (mime === 'image/webp') return buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
  return false;
}

async function saveImage(file) {
  if (!looksLikeImage(file.buffer, file.mimetype)) { const { ApiError } = require('../utils'); throw new ApiError(400, 'File is not a valid image'); }
  if (process.env.CLOUDINARY_URL) {
    const cloudinary = require('cloudinary').v2;       // reads CLOUDINARY_URL automatically
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: 'studio-booking', resource_type: 'image' }, (err, r) => err ? reject(err) : resolve(r.secure_url)).end(file.buffer);
    });
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${crypto.randomBytes(12).toString('hex')}.${EXT[file.mimetype]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), file.buffer);
  return `/uploads/${name}`;
}
module.exports = { saveImage, UPLOAD_DIR };
