import { Router } from 'express';
import {
  getAssetRegisterReport,
  getDepreciationReport,
  getValuationReport,
} from './reports.controller';
import { authenticate } from '../../middleware/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/asset-register', getAssetRegisterReport);
router.get('/depreciation', getDepreciationReport);
router.get('/valuation', getValuationReport);

export default router;
