import dotenv from 'dotenv';
dotenv.config();

const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'CLIENT_URL'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const e = process.env;
export const env = {
  NODE_ENV: e.NODE_ENV || 'development',
  isProd: e.NODE_ENV === 'production',
  PORT: Number(e.PORT) || 5000,
  CLIENT_URL: e.CLIENT_URL,
  ORIGINS: [e.CLIENT_URL, ...(e.CORS_EXTRA_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)],
  MONGODB_URI: e.MONGODB_URI,
  JWT_ACCESS_SECRET: e.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: e.JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES: e.JWT_ACCESS_EXPIRES || '15m',
  JWT_REFRESH_EXPIRES: e.JWT_REFRESH_EXPIRES || '7d',
  COOKIE_SAMESITE: e.COOKIE_SAMESITE || 'lax',
  BREVO_SENDER_EMAIL: e.BREVO_SENDER_EMAIL,
  BREVO_API_KEY: e.BREVO_API_KEY,
  CLOUDINARY: {
    cloud_name: e.CLOUDINARY_CLOUD_NAME,
    api_key: e.CLOUDINARY_API_KEY,
    api_secret: e.CLOUDINARY_API_SECRET,
  },
  EMAIL_FROM: e.EMAIL_FROM || 'Hirely <no-reply@hirely.app>',
};
