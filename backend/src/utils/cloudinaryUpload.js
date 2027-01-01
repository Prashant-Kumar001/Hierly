import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { ApiError } from './ApiError.js';

export const uploadBuffer = (buffer, { folder, resourceType = 'image', publicId, transformation }) =>
  new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured()) return reject(new ApiError(500, 'File storage is not configured', 'STORAGE_NOT_CONFIGURED'));
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType, public_id: publicId, transformation, overwrite: true },
      (err, result) => (err ? reject(new ApiError(502, 'Upload failed', 'UPLOAD_FAILED')) : resolve({ url: result.secure_url, publicId: result.public_id }))
    );
    stream.end(buffer);
  });

// Resume PDFs are stored as raw files so they can be opened inline via iframe.
export const uploadResumeBuffer = (buffer, ownerId) =>
  uploadBuffer(buffer, { folder: 'jobportal/resumes', resourceType: 'auto', publicId: `${ownerId}-${Date.now()}.pdf` });
export const uploadAvatarBuffer = (buffer, ownerId) =>
  uploadBuffer(buffer, { folder: 'jobportal/avatars', publicId: String(ownerId), transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'auto' }] });
export const uploadLogoBuffer = (buffer, companyId) =>
  uploadBuffer(buffer, { folder: 'jobportal/logos', publicId: String(companyId), transformation: [{ width: 400, height: 400, crop: 'pad', background: 'white' }] });

export const deleteByUrl = async (url, resourceType = 'image') => {
  if (!url || !isCloudinaryConfigured()) return;
  try {
    const tail = url.split('/upload/')[1]?.replace(/^v\d+\//, '');
    if (!tail) return;
    const publicId = resourceType === 'raw' ? tail : tail.replace(/\.[a-z0-9]+$/i, '');
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch { /* best effort */ }
};
