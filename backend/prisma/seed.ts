import { PrismaClient, Role, AssetStatus, DepreciationMethod } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  generateMonthlySchedule,
  calculateDisposalGainLoss,
} from '../src/services/depreciation.service';

const prisma = new PrismaClient();

function monthsAgoStartOfMonth(monthsAgo: number): Date {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
  return d;
}

async function main() {
  console.log('Seeding FAMS database for ABC Private Limited...');

  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Users
  const admin = await prisma.user.upsert({
    where: { email: 'admin@abc.com' },
    update: {},
    create: {
      name: 'Rajesh Sharma',
      email: 'admin@abc.com',
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager@abc.com' },
    update: {},
    create: {
      name: 'Priya Nair',
      email: 'manager@abc.com',
      passwordHash,
      role: Role.FINANCE_MANAGER,
    },
  });

  const exec = await prisma.user.upsert({
    where: { email: 'exec@abc.com' },
    update: {},
    create: {
      name: 'Amit Verma',
      email: 'exec@abc.com',
      passwordHash,
      role: Role.FINANCE_EXECUTIVE,
    },
  });

  // 2. Categories
  const categorySpecs = [
    { name: 'IT Equipment', description: 'Servers, laptops, networking hardware', defaultUsefulLifeYears: 5 },
    { name: 'Furniture', description: 'Office desks, chairs, conference tables', defaultUsefulLifeYears: 10 },
    { name: 'Vehicles', description: 'Company cars and delivery vans', defaultUsefulLifeYears: 8 },
    { name: 'Machinery', description: 'Industrial and manufacturing equipment', defaultUsefulLifeYears: 10 },
  ];

  const categories: Record<string, number> = {};
  for (const cat of categorySpecs) {
    const record = await prisma.assetCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: {
        name: cat.name,
        description: cat.description,
        defaultUsefulLifeYears: cat.defaultUsefulLifeYears,
        createdById: admin.id,
      },
    });
    categories[cat.name] = record.id;
  }

  // 3. Assets (idempotent by assetCode)
  // Reference Asset: AST-IT-001 capitalized 23 months ago (so including current month = 24 months elapsed)
  const cap24 = monthsAgoStartOfMonth(23);
  const cap12 = monthsAgoStartOfMonth(11);
  const cap18 = monthsAgoStartOfMonth(17);
  const cap30 = monthsAgoStartOfMonth(29);
  const cap1 = monthsAgoStartOfMonth(0);

  const assetDefs = [
    {
      assetCode: 'AST-IT-001',
      name: 'Dell PowerEdge R750 Server',
      categoryName: 'IT Equipment',
      purchaseDate: cap24,
      capitalizationDate: cap24,
      purchaseCost: '100000.00',
      residualValue: '10000.00',
      usefulLifeYears: 5,
      status: AssetStatus.APPROVED,
    },
    {
      assetCode: 'AST-FUR-001',
      name: 'Executive Conference Room Suite',
      categoryName: 'Furniture',
      purchaseDate: cap12,
      capitalizationDate: cap12,
      purchaseCost: '240000.00',
      residualValue: '24000.00',
      usefulLifeYears: 10,
      status: AssetStatus.APPROVED,
    },
    {
      assetCode: 'AST-VEH-001',
      name: 'Toyota Innova Hycross Fleet',
      categoryName: 'Vehicles',
      purchaseDate: cap18,
      capitalizationDate: cap18,
      purchaseCost: '2400000.00',
      residualValue: '240000.00',
      usefulLifeYears: 8,
      status: AssetStatus.APPROVED,
    },
    {
      assetCode: 'AST-MCH-001',
      name: 'CNC Precision Lathe Machine',
      categoryName: 'Machinery',
      purchaseDate: cap12,
      capitalizationDate: cap12,
      purchaseCost: '1500000.00',
      residualValue: '150000.00',
      usefulLifeYears: 10,
      status: AssetStatus.APPROVED,
    },
    {
      assetCode: 'AST-IT-002',
      name: 'MacBook Pro 16" Engineering Batch (5 Units)',
      categoryName: 'IT Equipment',
      purchaseDate: cap1,
      capitalizationDate: cap1,
      purchaseCost: '1250000.00',
      residualValue: '125000.00',
      usefulLifeYears: 5,
      status: AssetStatus.PENDING,
    },
    {
      assetCode: 'AST-IT-003',
      name: 'Cisco Core Switch 9300 (Disposed)',
      categoryName: 'IT Equipment',
      purchaseDate: cap30,
      capitalizationDate: cap30,
      purchaseCost: '300000.00',
      residualValue: '30000.00',
      usefulLifeYears: 5,
      status: AssetStatus.DISPOSED,
    },
  ];

  for (const def of assetDefs) {
    const existing = await prisma.asset.findUnique({ where: { assetCode: def.assetCode } });
    if (existing) {
      continue;
    }

    const isApprovedOrDisposed = def.status === AssetStatus.APPROVED || def.status === AssetStatus.DISPOSED;

    const created = await prisma.asset.create({
      data: {
        assetCode: def.assetCode,
        name: def.name,
        categoryId: categories[def.categoryName],
        purchaseDate: def.purchaseDate,
        capitalizationDate: def.capitalizationDate,
        purchaseCost: def.purchaseCost,
        residualValue: def.residualValue,
        usefulLifeYears: def.usefulLifeYears,
        depreciationMethod: DepreciationMethod.STRAIGHT_LINE,
        status: def.status,
        createdById: exec.id,
        approvedById: isApprovedOrDisposed ? manager.id : null,
        approvedAt: isApprovedOrDisposed ? def.capitalizationDate : null,
      },
    });

    await prisma.auditLog.create({
      data: {
        entityType: 'ASSET',
        entityId: created.id,
        action: 'CREATED',
        newValues: { assetCode: created.assetCode, name: created.name, status: AssetStatus.PENDING },
        performedById: exec.id,
      },
    });

    if (def.status === AssetStatus.APPROVED) {
      const schedule = generateMonthlySchedule({
        purchaseCost: def.purchaseCost,
        residualValue: def.residualValue,
        usefulLifeYears: def.usefulLifeYears,
        capitalizationDate: def.capitalizationDate,
      });

      await prisma.depreciationSchedule.createMany({
        data: schedule.map((row) => ({
          assetId: created.id,
          periodNumber: row.periodNumber,
          periodYear: row.periodYear,
          periodMonth: row.periodMonth,
          depreciationAmount: row.depreciationAmount.toFixed(2),
          accumulatedDepreciation: row.accumulatedDepreciation.toFixed(2),
          netBookValue: row.netBookValue.toFixed(2),
        })),
      });

      await prisma.auditLog.create({
        data: {
          entityType: 'ASSET',
          entityId: created.id,
          action: 'APPROVED',
          newValues: { status: AssetStatus.APPROVED },
          performedById: manager.id,
        },
      });
    } else if (def.status === AssetStatus.DISPOSED) {
      const fullSchedule = generateMonthlySchedule({
        purchaseCost: def.purchaseCost,
        residualValue: def.residualValue,
        usefulLifeYears: def.usefulLifeYears,
        capitalizationDate: def.capitalizationDate,
      });

      const disposalDate = monthsAgoStartOfMonth(2);
      const disposalYear = disposalDate.getUTCFullYear();
      const disposalMonth = disposalDate.getUTCMonth() + 1;

      const accruedRows = fullSchedule.filter(
        (r) => r.periodYear < disposalYear || (r.periodYear === disposalYear && r.periodMonth <= disposalMonth)
      );

      await prisma.depreciationSchedule.createMany({
        data: accruedRows.map((row) => ({
          assetId: created.id,
          periodNumber: row.periodNumber,
          periodYear: row.periodYear,
          periodMonth: row.periodMonth,
          depreciationAmount: row.depreciationAmount.toFixed(2),
          accumulatedDepreciation: row.accumulatedDepreciation.toFixed(2),
          netBookValue: row.netBookValue.toFixed(2),
        })),
      });

      const saleValue = '185000.00';
      const calc = calculateDisposalGainLoss(def.purchaseCost, saleValue, accruedRows, disposalDate);

      await prisma.assetDisposal.create({
        data: {
          assetId: created.id,
          disposalDate,
          saleValue,
          nbvAtDisposal: calc.nbvAtDisposal.toFixed(2),
          gainLoss: calc.gainLoss.toFixed(2),
          remarks: 'Upgraded core network infrastructure',
          recordedById: exec.id,
        },
      });

      await prisma.auditLog.create({
        data: {
          entityType: 'DISPOSAL',
          entityId: created.id,
          action: 'DISPOSED',
          newValues: {
            saleValue,
            nbvAtDisposal: calc.nbvAtDisposal.toFixed(2),
            gainLoss: calc.gainLoss.toFixed(2),
          },
          performedById: exec.id,
        },
      });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
