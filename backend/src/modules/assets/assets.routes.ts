import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import {
  getAssets,
  getAsset,
  postAsset,
  patchApproveAsset,
  patchRejectAsset,
  postDisposeAsset,
} from './assets.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { authorize } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

const router = Router();

const createAssetSchema = z.object({
  assetCode: z.string().min(2).max(50),
  name: z.string().min(2).max(200),
  categoryId: z.number().int().positive(),
  purchaseDate: z.string().min(1),
  capitalizationDate: z.string().min(1),
  purchaseCost: z.union([z.number().positive(), z.string().min(1)]),
  residualValue: z.union([z.number().min(0), z.string().min(1)]),
  usefulLifeYears: z.number().int().min(1).max(100),
});

const rejectSchema = z.object({
  rejectionReason: z.string().min(3).max(500),
});

const disposeSchema = z.object({
  disposalDate: z.string().min(1),
  saleValue: z.union([z.number().min(0), z.string().min(1)]),
  remarks: z.string().max(500).optional(),
});

router.use(authenticate);

router.get('/', getAssets);
router.get('/:id', getAsset);
router.post(
  '/',
  authorize(Role.ADMIN, Role.FINANCE_EXECUTIVE, Role.FINANCE_MANAGER),
  validateBody(createAssetSchema),
  postAsset
);
router.patch('/:id/approve', authorize(Role.ADMIN, Role.FINANCE_MANAGER), patchApproveAsset);
router.patch(
  '/:id/reject',
  authorize(Role.ADMIN, Role.FINANCE_MANAGER),
  validateBody(rejectSchema),
  patchRejectAsset
);
router.post(
  '/:id/dispose',
  authorize(Role.ADMIN, Role.FINANCE_EXECUTIVE, Role.FINANCE_MANAGER),
  validateBody(disposeSchema),
  postDisposeAsset
);

export default router;
