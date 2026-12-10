import { Request, Response, NextFunction } from 'express';
import { AssetStatus } from '@prisma/client';
import { getReportRows, generateCsv, generatePdfBuffer } from './reports.service';

async function handleReport(
  req: Request,
  res: Response,
  next: NextFunction,
  title: string,
  filenamePrefix: string
) {
  try {
    const { format = 'json', search, categoryId, status, asOfDate } = req.query;
    const rows = await getReportRows({
      search: typeof search === 'string' ? search : undefined,
      categoryId: categoryId ? Number(categoryId) : undefined,
      status: typeof status === 'string' && status in AssetStatus ? (status as AssetStatus) : undefined,
      asOfDate: typeof asOfDate === 'string' ? asOfDate : undefined,
    });

    if (format === 'csv') {
      const csv = generateCsv(rows);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filenamePrefix}.csv"`);
      res.send(csv);
      return;
    }

    if (format === 'pdf') {
      const pdf = await generatePdfBuffer(title, rows);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filenamePrefix}.pdf"`);
      res.send(pdf);
      return;
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export function getAssetRegisterReport(req: Request, res: Response, next: NextFunction) {
  return handleReport(req, res, next, 'Asset Register Report', 'asset-register');
}

export function getDepreciationReport(req: Request, res: Response, next: NextFunction) {
  return handleReport(req, res, next, 'Depreciation Schedule Summary Report', 'depreciation-report');
}

export function getValuationReport(req: Request, res: Response, next: NextFunction) {
  return handleReport(req, res, next, 'Asset Valuation Report', 'asset-valuation');
}
