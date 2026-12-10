import { Request, Response, NextFunction } from 'express';
import { getDashboardData } from './dashboard.service';

export async function getDashboard(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getDashboardData();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
