import { Router, Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth.middleware';
import { authorize } from '../../middleware/rbac.middleware';

const router = Router();
router.use(authenticate);

// GET /api/audit-logs
router.get(
  '/audit-logs',
  authorize(Role.ADMIN, Role.FINANCE_MANAGER),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const logs = await prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: {
          performedBy: { select: { id: true, name: true, email: true, role: true } },
        },
      });
      res.json({ success: true, data: logs });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/system/backup
router.get(
  '/system/backup',
  authorize(Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const [users, categories, assets, schedules, disposals, auditLogs] = await Promise.all([
        prisma.user.findMany({
          select: { id: true, name: true, email: true, role: true, createdAt: true },
        }),
        prisma.assetCategory.findMany(),
        prisma.asset.findMany(),
        prisma.depreciationSchedule.findMany(),
        prisma.assetDisposal.findMany(),
        prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }),
      ]);

      await prisma.auditLog.create({
        data: {
          entityType: 'SYSTEM',
          entityId: 0,
          action: 'DB_BACKUP',
          newValues: {
            timestamp: new Date().toISOString(),
            counts: {
              users: users.length,
              categories: categories.length,
              assets: assets.length,
              schedules: schedules.length,
              disposals: disposals.length,
            },
          },
          performedById: req.user!.userId,
        },
      });

      const snapshot = {
        metadata: {
          application: 'FAMS - ABC Private Limited',
          exportedAt: new Date().toISOString(),
          exportedBy: req.user!.email,
        },
        data: {
          users,
          categories,
          assets,
          depreciationSchedules: schedules,
          assetDisposals: disposals,
          auditLogs,
        },
      };

      const filename = `fams_backup_${new Date().toISOString().slice(0, 10)}.json`;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(JSON.stringify(snapshot, null, 2));
    } catch (err) {
      next(err);
    }
  }
);

export default router;
