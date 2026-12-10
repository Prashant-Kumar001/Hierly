import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

cloudinary.config({ ...env.CLOUDINARY, secure: true });
export const isCloudinaryConfigured = () => Boolean(env.CLOUDINARY.cloud_name && env.CLOUDINARY.api_key && env.CLOUDINARY.api_secret);
export default cloudinary;
