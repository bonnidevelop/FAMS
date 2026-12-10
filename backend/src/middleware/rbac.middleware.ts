import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { AppError } from '../utils/AppError';

export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Unauthorized', 401));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Forbidden: insufficient permissions for this action', 403));
      return;
    }
    next();
  };
}
