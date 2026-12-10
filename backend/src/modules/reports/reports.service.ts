import { AssetStatus, Prisma } from '@prisma/client';
import { Parser } from 'json2csv';
import PDFDocument from 'pdfkit';
import { prisma } from '../../config/prisma';
import {
  calculateDepreciationSummary,
  calculateValuationAsOf,
} from '../../services/depreciation.service';
import { formatINRPlain } from '../../utils/currency';

export interface ReportFilter {
  search?: string;
  categoryId?: number;
  status?: AssetStatus;
  asOfDate?: string;
}

export async function getReportRows(filter: ReportFilter) {
  const where: Prisma.AssetWhereInput = {};
  if (filter.search) {
    where.OR = [
      { assetCode: { contains: filter.search } },
      { name: { contains: filter.search } },
    ];
  }
  if (filter.categoryId) {
    where.categoryId = filter.categoryId;
  }
  if (filter.status) {
    where.status = filter.status;
  }

  const assets = await prisma.asset.findMany({
    where,
    orderBy: { assetCode: 'asc' },
    include: {
      category: { select: { name: true } },
      depreciationSchedules: {
        select: {
          periodYear: true,
          periodMonth: true,
          depreciationAmount: true,
        },
      },
      disposal: true,
    },
  });

  const asOf = filter.asOfDate ? new Date(filter.asOfDate) : new Date();

  return assets.map((asset) => {
    const summary = calculateDepreciationSummary(
      asset.purchaseCost.toString(),
      asset.residualValue.toString(),
      asset.usefulLifeYears
    );

    const effectiveDate =
      asset.status === AssetStatus.DISPOSED && asset.disposal
        ? asset.disposal.disposalDate
        : asOf;

    const val = calculateValuationAsOf(
      asset.purchaseCost.toString(),
      asset.status,
      asset.depreciationSchedules.map((s) => ({
        periodYear: s.periodYear,
        periodMonth: s.periodMonth,
        depreciationAmount: s.depreciationAmount.toString(),
      })),
      effectiveDate
    );

    return {
      assetCode: asset.assetCode,
      name: asset.name,
      category: asset.category.name,
      purchaseDate: asset.purchaseDate.toISOString().slice(0, 10),
      capitalizationDate: asset.capitalizationDate.toISOString().slice(0, 10),
      usefulLifeYears: asset.usefulLifeYears,
      status: asset.status,
      purchaseCost: asset.purchaseCost.toFixed(2),
      residualValue: asset.residualValue.toFixed(2),
      annualDepreciation: summary.annualDepreciation.toFixed(2),
      monthlyDepreciation: summary.monthlyDepreciation.toFixed(2),
      accumulatedDepreciation: val.accumulatedDepreciation.toFixed(2),
      netBookValue: asset.status === AssetStatus.DISPOSED ? '0.00' : val.netBookValue.toFixed(2),
    };
  });
}

export function generateCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) {
    return '';
  }
  const parser = new Parser();
  return parser.parse(rows);
}

export function generatePdfBuffer(
  title: string,
  rows: Array<Record<string, string | number>>
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(16).font('Helvetica-Bold').text('ABC Private Limited — FAMS', { align: 'left' });
    doc.fontSize(12).font('Helvetica').text(title, { align: 'left' });
    doc.fontSize(9).fillColor('#555555').text(`Generated: ${new Date().toISOString().slice(0, 10)}`);
    doc.moveDown(1);

    // Table header
    doc.fillColor('#000000').fontSize(8).font('Helvetica-Bold');
    const colX = [40, 105, 240, 320, 390, 475, 560, 645, 730];
    const headers = [
      'Code',
      'Asset Name',
      'Category',
      'Status',
      'Cost (INR)',
      'Annual Dep.',
      'Accum. Dep.',
      'Current NBV',
      'Life',
    ];
    const headerY = doc.y;
    headers.forEach((h, i) => {
      doc.text(h, colX[i], headerY, { width: 80 });
    });
    doc.moveDown(0.6);
    doc.moveTo(40, doc.y).lineTo(790, doc.y).stroke();
    doc.moveDown(0.4);

    // Rows
    doc.font('Helvetica').fontSize(8);
    for (const r of rows) {
      if (doc.y > 530) {
        doc.addPage();
      }
      const y = doc.y;
      doc.text(String(r.assetCode), colX[0], y, { width: 60 });
      doc.text(String(r.name).slice(0, 24), colX[1], y, { width: 130 });
      doc.text(String(r.category), colX[2], y, { width: 75 });
      doc.text(String(r.status), colX[3], y, { width: 65 });
      doc.text(formatINRPlain(r.purchaseCost), colX[4], y, { width: 80 });
      doc.text(formatINRPlain(r.annualDepreciation), colX[5], y, { width: 80 });
      doc.text(formatINRPlain(r.accumulatedDepreciation), colX[6], y, { width: 80 });
      doc.text(formatINRPlain(r.netBookValue), colX[7], y, { width: 80 });
      doc.text(`${r.usefulLifeYears} yrs`, colX[8], y, { width: 45 });
      doc.moveDown(0.8);
    }

    doc.end();
  });
}
