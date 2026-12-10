import { describe, it, expect } from 'vitest';
import Decimal from 'decimal.js';
import {
  calculateDepreciationSummary,
  generateMonthlySchedule,
  calculateValuationAsOf,
  calculateDisposalGainLoss,
} from '../src/services/depreciation.service';

describe('Straight-Line Depreciation Engine', () => {
  it('verifies benchmark: 100000 cost, 10000 residual, 5 yrs -> 18000/yr, 1500/mo, 36000 accum & 64000 NBV at 24 months', () => {
    const summary = calculateDepreciationSummary('100000.00', '10000.00', 5);
    expect(summary.depreciableBase.toFixed(2)).toBe('90000.00');
    expect(summary.annualDepreciation.toFixed(2)).toBe('18000.00');
    expect(summary.monthlyDepreciation.toFixed(2)).toBe('1500.00');
    expect(summary.totalMonths).toBe(60);

    const capDate = new Date(Date.UTC(2024, 0, 15)); // Jan 2024
    const schedule = generateMonthlySchedule({
      purchaseCost: '100000.00',
      residualValue: '10000.00',
      usefulLifeYears: 5,
      capitalizationDate: capDate,
    });

    expect(schedule).toHaveLength(60);
    // After 24 months (Jan 2024 .. Dec 2025)
    const asOf24Months = new Date(Date.UTC(2025, 11, 31));
    const valuation = calculateValuationAsOf('100000.00', 'APPROVED', schedule, asOf24Months);
    expect(valuation.accumulatedDepreciation.toFixed(2)).toBe('36000.00');
    expect(valuation.netBookValue.toFixed(2)).toBe('64000.00');

    // Final month check
    const lastRow = schedule[schedule.length - 1];
    expect(lastRow.accumulatedDepreciation.toFixed(2)).toBe('90000.00');
    expect(lastRow.netBookValue.toFixed(2)).toBe('10000.00');
  });

  it('handles rounding penny adjustment in the final month so Final NBV === Residual Value', () => {
    // 10000 - 1000 = 9000 over 7 years (84 months) -> 9000 / 84 = 107.142857...
    const capDate = new Date(Date.UTC(2025, 0, 1));
    const schedule = generateMonthlySchedule({
      purchaseCost: '10000.00',
      residualValue: '1000.00',
      usefulLifeYears: 7,
      capitalizationDate: capDate,
    });

    expect(schedule).toHaveLength(84);
    const firstRow = schedule[0];
    expect(firstRow.depreciationAmount.toFixed(2)).toBe('107.14');

    const lastRow = schedule[schedule.length - 1];
    expect(lastRow.accumulatedDepreciation.toFixed(2)).toBe('9000.00');
    expect(lastRow.netBookValue.toFixed(2)).toBe('1000.00');
  });

  it('returns 0 accumulated depreciation and full purchaseCost for PENDING and REJECTED assets', () => {
    const capDate = new Date(Date.UTC(2024, 0, 1));
    const schedule = generateMonthlySchedule({
      purchaseCost: '50000.00',
      residualValue: '5000.00',
      usefulLifeYears: 5,
      capitalizationDate: capDate,
    });

    const pendingVal = calculateValuationAsOf('50000.00', 'PENDING', schedule, new Date(Date.UTC(2026, 0, 1)));
    expect(pendingVal.accumulatedDepreciation.toFixed(2)).toBe('0.00');
    expect(pendingVal.netBookValue.toFixed(2)).toBe('50000.00');

    const rejectedVal = calculateValuationAsOf('50000.00', 'REJECTED', schedule, new Date(Date.UTC(2026, 0, 1)));
    expect(rejectedVal.accumulatedDepreciation.toFixed(2)).toBe('0.00');
    expect(rejectedVal.netBookValue.toFixed(2)).toBe('50000.00');
  });

  it('computes disposal gain and loss accurately', () => {
    const capDate = new Date(Date.UTC(2024, 0, 1)); // Jan 2024
    const schedule = generateMonthlySchedule({
      purchaseCost: '100000.00',
      residualValue: '10000.00',
      usefulLifeYears: 5,
      capitalizationDate: capDate,
    });

    // Dispose at Dec 2025 (24 months -> NBV = 64000.00)
    const disposalDate = new Date(Date.UTC(2025, 11, 15));

    // Sale at 70000 -> Gain of 6000
    const gainResult = calculateDisposalGainLoss('100000.00', '70000.00', schedule, disposalDate);
    expect(gainResult.accumulatedDepreciation.toFixed(2)).toBe('36000.00');
    expect(gainResult.nbvAtDisposal.toFixed(2)).toBe('64000.00');
    expect(gainResult.gainLoss.toFixed(2)).toBe('6000.00');

    // Sale at 50000 -> Loss of -14000
    const lossResult = calculateDisposalGainLoss('100000.00', '50000.00', schedule, disposalDate);
    expect(lossResult.gainLoss.toFixed(2)).toBe('-14000.00');
  });

  it('throws on invalid financial inputs', () => {
    expect(() => calculateDepreciationSummary('0', '0', 5)).toThrow();
    expect(() => calculateDepreciationSummary('10000', '10000', 5)).toThrow();
    expect(() => calculateDepreciationSummary('10000', '-100', 5)).toThrow();
    expect(() => calculateDepreciationSummary('10000', '1000', 0)).toThrow();
    expect(() => new Decimal(0)).not.toThrow();
  });
});
