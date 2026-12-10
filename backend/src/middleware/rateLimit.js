import rateLimit from 'express-rate-limit';

const make = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { success: false, message, code: 'RATE_LIMITED' } });

export const globalLimiter = make(15 * 60 * 1000, 600, 'Too many requests, please try again later');
export const authLimiter = make(15 * 60 * 1000, 30, 'Too many attempts, please try again in a few minutes');
export const otpLimiter = make(10 * 60 * 1000, 8, 'Too many code requests, please wait before trying again');
