import { AssetStatus, DepreciationMethod, Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';
import {
  calculateDepreciationSummary,
  calculateDisposalGainLoss,
  calculateValuationAsOf,
  generateMonthlySchedule,
} from '../../services/depreciation.service';

export interface ListAssetsQuery {
  search?: string;
  categoryId?: number;
  status?: AssetStatus;
  page?: number;
  limit?: number;
}

export async function listAssets(query: ListAssetsQuery) {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const where: Prisma.AssetWhereInput = {};
  if (query.search) {
    where.OR = [
      { assetCode: { contains: query.search } },
      { name: { contains: query.search } },
    ];
  }
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }
  if (query.status) {
    where.status = query.status;
  }

  const [total, assets] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { id: true, name: true } },
        depreciationSchedules: {
          select: {
            periodYear: true,
            periodMonth: true,
            depreciationAmount: true,
          },
        },
        disposal: true,
      },
    }),
  ]);

  const now = new Date();
  const items = assets.map((asset) => {
    const asOf = asset.status === AssetStatus.DISPOSED && asset.disposal
      ? asset.disposal.disposalDate
      : now;

    const valuation = calculateValuationAsOf(
      asset.purchaseCost.toString(),
      asset.status,
      asset.depreciationSchedules.map((s) => ({
        periodYear: s.periodYear,
        periodMonth: s.periodMonth,
        depreciationAmount: s.depreciationAmount.toString(),
      })),
      asOf
    );

    const summary = calculateDepreciationSummary(
      asset.purchaseCost.toString(),
      asset.residualValue.toString(),
      asset.usefulLifeYears
    );

    const { depreciationSchedules: _schedules, ...rest } = asset;
    return {
      ...rest,
      purchaseCost: asset.purchaseCost.toFixed(2),
      residualValue: asset.residualValue.toFixed(2),
      annualDepreciation: summary.annualDepreciation.toFixed(2),
      monthlyDepreciation: summary.monthlyDepreciation.toFixed(2),
      accumulatedDepreciation: valuation.accumulatedDepreciation.toFixed(2),
      currentNbv:
        asset.status === AssetStatus.DISPOSED
          ? '0.00'
          : valuation.netBookValue.toFixed(2),
    };
  });

  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getAssetById(id: number) {
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: {
      category: true,
      createdBy: { select: { id: true, name: true, email: true, role: true } },
      approvedBy: { select: { id: true, name: true, email: true, role: true } },
      depreciationSchedules: { orderBy: { periodNumber: 'asc' } },
      disposal: {
        include: {
          recordedBy: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!asset) {
    throw new AppError('Asset not found', 404);
  }

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      entityId: id,
      entityType: { in: ['ASSET', 'DISPOSAL'] },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      performedBy: { select: { id: true, name: true, role: true } },
    },
  });

  const summary = calculateDepreciationSummary(
    asset.purchaseCost.toString(),
    asset.residualValue.toString(),
    asset.usefulLifeYears
  );

  const asOf =
    asset.status === AssetStatus.DISPOSED && asset.disposal
      ? asset.disposal.disposalDate
      : new Date();

  const valuation = calculateValuationAsOf(
    asset.purchaseCost.toString(),
    asset.status,
    asset.depreciationSchedules.map((s) => ({
      periodYear: s.periodYear,
      periodMonth: s.periodMonth,
      depreciationAmount: s.depreciationAmount.toString(),
    })),
    asOf
  );

  return {
    ...asset,
    purchaseCost: asset.purchaseCost.toFixed(2),
    residualValue: asset.residualValue.toFixed(2),
    financials: {
      depreciableBase: summary.depreciableBase.toFixed(2),
      annualDepreciation: summary.annualDepreciation.toFixed(2),
      monthlyDepreciation: summary.monthlyDepreciation.toFixed(2),
      accumulatedDepreciation: valuation.accumulatedDepreciation.toFixed(2),
      currentNbv:
        asset.status === AssetStatus.DISPOSED
          ? '0.00'
          : valuation.netBookValue.toFixed(2),
    },
    depreciationSchedules: asset.depreciationSchedules.map((s) => ({
      ...s,
      depreciationAmount: s.depreciationAmount.toFixed(2),
      accumulatedDepreciation: s.accumulatedDepreciation.toFixed(2),
      netBookValue: s.netBookValue.toFixed(2),
    })),
    disposal: asset.disposal
      ? {
          ...asset.disposal,
          saleValue: asset.disposal.saleValue.toFixed(2),
          nbvAtDisposal: asset.disposal.nbvAtDisposal.toFixed(2),
          gainLoss: asset.disposal.gainLoss.toFixed(2),
        }
      : null,
    auditLogs,
  };
}

export async function createAsset(
  data: {
    assetCode: string;
    name: string;
    categoryId: number;
    purchaseDate: string;
    capitalizationDate: string;
    purchaseCost: string | number;
    residualValue: string | number;
    usefulLifeYears: number;
  },
  userId: number
) {
  const existingCode = await prisma.asset.findUnique({ where: { assetCode: data.assetCode } });
  if (existingCode) {
    throw new AppError(`Asset code "${data.assetCode}" already exists`, 409);
  }

  const category = await prisma.assetCategory.findUnique({ where: { id: data.categoryId } });
  if (!category) {
    throw new AppError('Asset category not found', 404);
  }

  const cost = new Decimal(data.purchaseCost);
  const residual = new Decimal(data.residualValue);
  if (cost.lte(0)) {
    throw new AppError('Purchase cost must be greater than zero', 400);
  }
  if (residual.lt(0) || residual.gte(cost)) {
    throw new AppError('Residual value must be >= 0 and less than purchase cost', 400);
  }

  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.create({
      data: {
        assetCode: data.assetCode,
        name: data.name,
        categoryId: data.categoryId,
        purchaseDate: new Date(data.purchaseDate),
        capitalizationDate: new Date(data.capitalizationDate),
        purchaseCost: cost.toFixed(2),
        residualValue: residual.toFixed(2),
        usefulLifeYears: data.usefulLifeYears,
        depreciationMethod: DepreciationMethod.STRAIGHT_LINE,
        status: AssetStatus.PENDING,
        createdById: userId,
      },
      include: { category: true },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'ASSET',
        entityId: asset.id,
        action: 'CREATED',
        newValues: {
          assetCode: asset.assetCode,
          name: asset.name,
          purchaseCost: asset.purchaseCost.toFixed(2),
          status: AssetStatus.PENDING,
        },
        performedById: userId,
      },
    });

    return asset;
  });
}

export async function approveAsset(id: number, userId: number) {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    throw new AppError('Asset not found', 404);
  }
  if (asset.status !== AssetStatus.PENDING) {
    throw new AppError(`Only PENDING assets can be approved (current status: ${asset.status})`, 400);
  }

  const schedule = generateMonthlySchedule({
    purchaseCost: asset.purchaseCost.toString(),
    residualValue: asset.residualValue.toString(),
    usefulLifeYears: asset.usefulLifeYears,
    capitalizationDate: asset.capitalizationDate,
  });

  return prisma.$transaction(async (tx) => {
    const updated = await tx.asset.update({
      where: { id },
      data: {
        status: AssetStatus.APPROVED,
        approvedById: userId,
        approvedAt: new Date(),
        rejectionReason: null,
      },
    });

    await tx.depreciationSchedule.createMany({
      data: schedule.map((row) => ({
        assetId: id,
        periodNumber: row.periodNumber,
        periodYear: row.periodYear,
        periodMonth: row.periodMonth,
        depreciationAmount: row.depreciationAmount.toFixed(2),
        accumulatedDepreciation: row.accumulatedDepreciation.toFixed(2),
        netBookValue: row.netBookValue.toFixed(2),
      })),
    });

    await tx.auditLog.create({
      data: {
        entityType: 'ASSET',
        entityId: id,
        action: 'APPROVED',
        oldValues: { status: AssetStatus.PENDING },
        newValues: { status: AssetStatus.APPROVED, scheduleMonths: schedule.length },
        performedById: userId,
      },
    });

    return updated;
  });
}

export async function rejectAsset(id: number, rejectionReason: string, userId: number) {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    throw new AppError('Asset not found', 404);
  }
  if (asset.status !== AssetStatus.PENDING) {
    throw new AppError(`Only PENDING assets can be rejected (current status: ${asset.status})`, 400);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.asset.update({
      where: { id },
      data: {
        status: AssetStatus.REJECTED,
        rejectionReason,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'ASSET',
        entityId: id,
        action: 'REJECTED',
        oldValues: { status: AssetStatus.PENDING },
        newValues: { status: AssetStatus.REJECTED, rejectionReason },
        performedById: userId,
      },
    });

    return updated;
  });
}

export async function disposeAsset(
  id: number,
  data: { disposalDate: string; saleValue: string | number; remarks?: string },
  userId: number
) {
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: { depreciationSchedules: true },
  });

  if (!asset) {
    throw new AppError('Asset not found', 404);
  }
  if (asset.status !== AssetStatus.APPROVED) {
    throw new AppError(`Only APPROVED assets can be disposed (current status: ${asset.status})`, 400);
  }

  const disposalDate = new Date(data.disposalDate);
  if (disposalDate < asset.capitalizationDate) {
    throw new AppError('Disposal date cannot be earlier than capitalization date', 400);
  }

  const calc = calculateDisposalGainLoss(
    asset.purchaseCost.toString(),
    data.saleValue,
    asset.depreciationSchedules.map((s) => ({
      periodYear: s.periodYear,
      periodMonth: s.periodMonth,
      depreciationAmount: s.depreciationAmount.toString(),
    })),
    disposalDate
  );

  const disposalYear = disposalDate.getUTCFullYear();
  const disposalMonth = disposalDate.getUTCMonth() + 1;

  return prisma.$transaction(async (tx) => {
    const disposal = await tx.assetDisposal.create({
      data: {
        assetId: id,
        disposalDate,
        saleValue: new Decimal(data.saleValue).toFixed(2),
        nbvAtDisposal: calc.nbvAtDisposal.toFixed(2),
        gainLoss: calc.gainLoss.toFixed(2),
        remarks: data.remarks,
        recordedById: userId,
      },
    });

    await tx.asset.update({
      where: { id },
      data: { status: AssetStatus.DISPOSED },
    });

    // Delete future unaccrued depreciation schedule rows after disposalDate
    await tx.depreciationSchedule.deleteMany({
      where: {
        assetId: id,
        OR: [
          { periodYear: { gt: disposalYear } },
          { periodYear: disposalYear, periodMonth: { gt: disposalMonth } },
        ],
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'DISPOSAL',
        entityId: id,
        action: 'DISPOSED',
        oldValues: { status: AssetStatus.APPROVED },
        newValues: {
          status: AssetStatus.DISPOSED,
          disposalDate: data.disposalDate,
          saleValue: new Decimal(data.saleValue).toFixed(2),
          nbvAtDisposal: calc.nbvAtDisposal.toFixed(2),
          gainLoss: calc.gainLoss.toFixed(2),
        },
        performedById: userId,
      },
    });

    return disposal;
  });
}
