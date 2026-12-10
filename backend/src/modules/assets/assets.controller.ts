import { Request, Response, NextFunction } from 'express';
import { AssetStatus } from '@prisma/client';
import {
  listAssets,
  getAssetById,
  createAsset,
  approveAsset,
  rejectAsset,
  disposeAsset,
} from './assets.service';
import { AppError } from '../../utils/AppError';

function parseId(raw: string | string[]): number {
  const id = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid asset ID', 400);
  }
  return id;
}

export async function getAssets(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { search, categoryId, status, page, limit } = req.query;
    const result = await listAssets({
      search: typeof search === 'string' ? search : undefined,
      categoryId: categoryId ? Number(categoryId) : undefined,
      status: typeof status === 'string' && status in AssetStatus ? (status as AssetStatus) : undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getAsset(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const asset = await getAssetById(id);
    res.json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
}

export async function postAsset(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const asset = await createAsset(req.body, req.user!.userId);
    res.status(201).json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
}

export async function patchApproveAsset(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const asset = await approveAsset(id, req.user!.userId);
    res.json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
}

export async function patchRejectAsset(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const asset = await rejectAsset(id, req.body.rejectionReason, req.user!.userId);
    res.json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
}

export async function postDisposeAsset(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const disposal = await disposeAsset(id, req.body, req.user!.userId);
    res.status(201).json({ success: true, data: disposal });
  } catch (err) {
    next(err);
  }
}
