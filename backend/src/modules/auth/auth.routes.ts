import { Router } from 'express';
import { z } from 'zod';
import { login, me } from './auth.controller';
import { authenticate } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', validateBody(loginSchema), login);
router.get('/me', authenticate, me);

export default router;
