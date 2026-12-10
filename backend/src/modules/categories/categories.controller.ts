import { Request, Response, NextFunction } from 'express';
import { listCategories, createCategory, updateCategory } from './categories.service';
import { AppError } from '../../utils/AppError';

export async function getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const categories = await listCategories();
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function postCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const category = await createCategory(req.body, req.user!.userId);
    res.status(201).json({ success: true, data: category });
  } catch (err) {
    next(err);
  }
}

export async function putCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid category ID', 400);
    }
    const category = await updateCategory(id, req.body, req.user!.userId);
    res.json({ success: true, data: category });
  } catch (err) {
    next(err);
  }
}
