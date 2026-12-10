import { ApiError } from '../utils/ApiError.js';

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden(`This action is limited to: ${roles.join(', ')}`));
  next();
};

// Recruiter must belong to a company before using ATS features
export const requireCompany = (req, _res, next) => {
  if (req.user.role === 'admin') return next();
  if (!req.user.company) return next(ApiError.forbidden('Create your company profile first', 'NO_COMPANY'));
  next();
};
