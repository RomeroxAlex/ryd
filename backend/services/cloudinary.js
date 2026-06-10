const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Carpetas en Cloudinary por tipo de imagen
const FOLDERS = {
  avatar:   'ryd/avatars',
  dui:      'ryd/duis',
  licencia: 'ryd/licencias',
  vehiculo: 'ryd/vehiculos',
};

function makeUploader(folder, allowedFormats = ['jpg', 'jpeg', 'png', 'webp']) {
  const storage = new CloudinaryStorage({
    cloudinary,
    params: {
      folder,
      allowed_formats: allowedFormats,
      transformation: [{ quality: 'auto', fetch_format: 'auto' }],
    },
  });
  return multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  });
}

const uploaders = {
  avatar:   makeUploader(FOLDERS.avatar),
  dui:      makeUploader(FOLDERS.dui),
  licencia: makeUploader(FOLDERS.licencia),
  vehiculo: makeUploader(FOLDERS.vehiculo),
};

// Eliminar imagen de Cloudinary por URL
async function deleteImage(url) {
  if (!url) return;
  try {
    // Extraer public_id de la URL
    const parts = url.split('/');
    const folderIdx = parts.findIndex(p => p === 'ryd');
    if (folderIdx === -1) return;
    const publicId = parts.slice(folderIdx).join('/').replace(/\.[^.]+$/, '');
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('Error eliminando imagen de Cloudinary:', err.message);
  }
}

module.exports = { cloudinary, uploaders, deleteImage };
