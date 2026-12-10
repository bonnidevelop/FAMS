import { AssetStatus } from '@prisma/client';
import Decimal from 'decimal.js';
import { prisma } from '../../config/prisma';
import { calculateValuationAsOf } from '../../services/depreciation.service';

export async function getDashboardData() {
  const [assets, pendingCount] = await Promise.all([
    prisma.asset.findMany({
      where: { status: AssetStatus.APPROVED },
      include: {
        category: { select: { id: true, name: true } },
        depreciationSchedules: {
          select: {
            periodYear: true,
            periodMonth: true,
            depreciationAmount: true,
          },
        },
      },
    }),
    prisma.asset.count({ where: { status: AssetStatus.PENDING } }),
  ]);

  const now = new Date();
  let totalPurchaseValue = new Decimal(0);
  let totalAccumulatedDepreciation = new Decimal(0);
  let totalCurrentNbv = new Decimal(0);

  const categoryMap = new Map<
    string,
    {
      categoryName: string;
      assetCount: number;
      purchaseValue: Decimal;
      accumulatedDepreciation: Decimal;
      currentNbv: Decimal;
    }
  >();

  for (const asset of assets) {
    const val = calculateValuationAsOf(
      asset.purchaseCost.toString(),
      asset.status,
      asset.depreciationSchedules.map((s) => ({
        periodYear: s.periodYear,
        periodMonth: s.periodMonth,
        depreciationAmount: s.depreciationAmount.toString(),
      })),
      now
    );

    const cost = new Decimal(asset.purchaseCost.toString());
    totalPurchaseValue = totalPurchaseValue.plus(cost);
    totalAccumulatedDepreciation = totalAccumulatedDepreciation.plus(val.accumulatedDepreciation);
    totalCurrentNbv = totalCurrentNbv.plus(val.netBookValue);

    const catName = asset.category.name;
    const existing = categoryMap.get(catName) || {
      categoryName: catName,
      assetCount: 0,
      purchaseValue: new Decimal(0),
      accumulatedDepreciation: new Decimal(0),
      currentNbv: new Decimal(0),
    };

    existing.assetCount += 1;
    existing.purchaseValue = existing.purchaseValue.plus(cost);
    existing.accumulatedDepreciation = existing.accumulatedDepreciation.plus(val.accumulatedDepreciation);
    existing.currentNbv = existing.currentNbv.plus(val.netBookValue);
    categoryMap.set(catName, existing);
  }

  const categoryBreakdown = Array.from(categoryMap.values()).map((c) => ({
    categoryName: c.categoryName,
    assetCount: c.assetCount,
    purchaseValue: c.purchaseValue.toFixed(2),
    accumulatedDepreciation: c.accumulatedDepreciation.toFixed(2),
    currentNbv: c.currentNbv.toFixed(2),
  }));

  return {
    kpis: {
      totalActiveAssets: assets.length,
      totalPurchaseValue: totalPurchaseValue.toFixed(2),
      totalAccumulatedDepreciation: totalAccumulatedDepreciation.toFixed(2),
      totalCurrentNbv: totalCurrentNbv.toFixed(2),
      pendingApprovalsCount: pendingCount,
    },
    categoryBreakdown,
  };
}
