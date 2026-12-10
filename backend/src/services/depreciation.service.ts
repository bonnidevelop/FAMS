import Decimal from 'decimal.js';

export interface DepreciationInput {
  purchaseCost: Decimal.Value;
  residualValue: Decimal.Value;
  usefulLifeYears: number;
  capitalizationDate: Date;
}

export interface DepreciationSummary {
  depreciableBase: Decimal;
  annualDepreciation: Decimal;
  monthlyDepreciation: Decimal;
  totalMonths: number;
}

export interface ScheduleRowInput {
  periodNumber: number;
  periodYear: number;
  periodMonth: number;
  depreciationAmount: Decimal;
  accumulatedDepreciation: Decimal;
  netBookValue: Decimal;
}

export interface ValuationResult {
  accumulatedDepreciation: Decimal;
  netBookValue: Decimal;
}

export interface DisposalCalculationResult {
  accumulatedDepreciation: Decimal;
  nbvAtDisposal: Decimal;
  gainLoss: Decimal;
}

/**
 * Computes annual and monthly straight-line depreciation figures using Decimal.js.
 */
export function calculateDepreciationSummary(
  purchaseCost: Decimal.Value,
  residualValue: Decimal.Value,
  usefulLifeYears: number
): DepreciationSummary {
  const cost = new Decimal(purchaseCost);
  const residual = new Decimal(residualValue);

  if (cost.lte(0)) {
    throw new Error('Purchase cost must be greater than zero.');
  }
  if (residual.lt(0)) {
    throw new Error('Residual value cannot be negative.');
  }
  if (residual.gte(cost)) {
    throw new Error('Residual value must be less than purchase cost.');
  }
  if (!Number.isInteger(usefulLifeYears) || usefulLifeYears <= 0) {
    throw new Error('Useful life years must be a positive integer.');
  }

  const depreciableBase = cost.minus(residual).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const annualDepreciation = depreciableBase
    .div(usefulLifeYears)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const totalMonths = usefulLifeYears * 12;
  const monthlyDepreciation = depreciableBase
    .div(totalMonths)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    depreciableBase,
    annualDepreciation,
    monthlyDepreciation,
    totalMonths,
  };
}

/**
 * Generates the full monthly straight-line depreciation schedule starting from
 * the calendar month/year of capitalizationDate.
 * Adjusts the final month by any rounding penny so:
 *   Final Accumulated Depreciation === Depreciable Base
 *   Final NBV === Residual Value
 */
export function generateMonthlySchedule(input: DepreciationInput): ScheduleRowInput[] {
  const cost = new Decimal(input.purchaseCost);
  const residual = new Decimal(input.residualValue);
  const { depreciableBase, monthlyDepreciation, totalMonths } = calculateDepreciationSummary(
    cost,
    residual,
    input.usefulLifeYears
  );

  const startYear = input.capitalizationDate.getUTCFullYear();
  const startMonth = input.capitalizationDate.getUTCMonth() + 1; // 1-12

  const rows: ScheduleRowInput[] = [];
  let accumulated = new Decimal(0);

  for (let i = 0; i < totalMonths; i++) {
    const periodNumber = i + 1;
    const totalMonthOffset = startMonth - 1 + i;
    const periodYear = startYear + Math.floor(totalMonthOffset / 12);
    const periodMonth = (totalMonthOffset % 12) + 1;

    const isLastMonth = periodNumber === totalMonths;
    const depreciationAmount = isLastMonth
      ? depreciableBase.minus(accumulated).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : monthlyDepreciation;

    accumulated = accumulated.plus(depreciationAmount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const netBookValue = cost.minus(accumulated).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    rows.push({
      periodNumber,
      periodYear,
      periodMonth,
      depreciationAmount,
      accumulatedDepreciation: accumulated,
      netBookValue,
    });
  }

  return rows;
}

/**
 * Calculates accumulated depreciation and NBV as of a given date (defaults to today)
 * from an asset's schedule rows.
 */
export function calculateValuationAsOf(
  purchaseCost: Decimal.Value,
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'DISPOSED',
  scheduleRows: Array<{
    periodYear: number;
    periodMonth: number;
    depreciationAmount: Decimal.Value;
  }>,
  asOfDate: Date = new Date()
): ValuationResult {
  const cost = new Decimal(purchaseCost).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  if (status === 'PENDING' || status === 'REJECTED') {
    return {
      accumulatedDepreciation: new Decimal(0).toDecimalPlaces(2),
      netBookValue: cost,
    };
  }

  const asOfYear = asOfDate.getUTCFullYear();
  const asOfMonth = asOfDate.getUTCMonth() + 1;

  let accumulated = new Decimal(0);
  for (const row of scheduleRows) {
    if (
      row.periodYear < asOfYear ||
      (row.periodYear === asOfYear && row.periodMonth <= asOfMonth)
    ) {
      accumulated = accumulated.plus(new Decimal(row.depreciationAmount));
    }
  }

  accumulated = accumulated.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const netBookValue = cost.minus(accumulated).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    accumulatedDepreciation: accumulated,
    netBookValue,
  };
}

/**
 * Calculates NBV at disposal and Gain/(Loss) on disposal.
 */
export function calculateDisposalGainLoss(
  purchaseCost: Decimal.Value,
  saleValue: Decimal.Value,
  scheduleRows: Array<{
    periodYear: number;
    periodMonth: number;
    depreciationAmount: Decimal.Value;
  }>,
  disposalDate: Date
): DisposalCalculationResult {
  const sale = new Decimal(saleValue).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (sale.lt(0)) {
    throw new Error('Sale value cannot be negative.');
  }

  const { accumulatedDepreciation, netBookValue } = calculateValuationAsOf(
    purchaseCost,
    'APPROVED',
    scheduleRows,
    disposalDate
  );

  const gainLoss = sale.minus(netBookValue).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    accumulatedDepreciation,
    nbvAtDisposal: netBookValue,
    gainLoss,
  };
}
