import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { getCategories, postCategory, putCategory } from './categories.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { authorize } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

const router = Router();

const createCategorySchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  defaultUsefulLifeYears: z.number().int().min(1).max(100),
});

const updateCategorySchema = createCategorySchema.partial();

router.use(authenticate);

router.get('/', getCategories);
router.post('/', authorize(Role.ADMIN), validateBody(createCategorySchema), postCategory);
router.put('/:id', authorize(Role.ADMIN), validateBody(updateCategorySchema), putCategory);

export default router;
