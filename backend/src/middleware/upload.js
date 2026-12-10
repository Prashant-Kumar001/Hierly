import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const storage = multer.memoryStorage();
const make = (mimes, maxMb, msg) =>
  multer({
    storage,
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => (mimes.includes(file.mimetype) ? cb(null, true) : cb(ApiError.badRequest(msg, 'INVALID_FILE'))),
  });

export const uploadResume = make(['application/pdf'], 5, 'Resume must be a PDF file (max 5 MB)');
export const uploadImage = make(['image/jpeg', 'image/png', 'image/webp'], 2, 'Image must be JPG, PNG or WebP (max 2 MB)');
