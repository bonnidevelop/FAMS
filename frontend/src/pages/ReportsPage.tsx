import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { api, formatINR } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';

type ReportType = 'asset-register' | 'depreciation' | 'valuation';

interface ReportRow {
  assetCode: string;
  name: string;
  category: string;
  status: string;
  purchaseCost: string;
  annualDepreciation: string;
  accumulatedDepreciation: string;
  netBookValue: string;
  usefulLifeYears: number;
}

export function ReportsPage() {
  const [tab, setTab] = useState<ReportType>('asset-register');
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/reports/${tab}`, { params: { status: status || undefined } })
      .then((res) => setRows(res.data.data))
      .finally(() => setLoading(false));
  }, [tab, status]);

  const downloadFile = async (format: 'csv' | 'pdf') => {
    const res = await api.get(`/reports/${tab}`, {
      params: { format, status: status || undefined },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${tab}.${format}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports Center</h1>
          <p className="text-sm text-slate-500">
            Generate and export financial asset reports in CSV or PDF format
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => downloadFile('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export CSV
          </button>
          <button
            onClick={() => downloadFile('pdf')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Tabs + Filter */}
      <div className="flex items-center justify-between flex-wrap gap-3 border-b border-slate-200 pb-3">
        <div className="flex gap-2">
          {[
            { id: 'asset-register', label: 'Asset Register' },
            { id: 'depreciation', label: 'Depreciation Report' },
            { id: 'valuation', label: 'Asset Valuation Report' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as ReportType)}
              className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                tab === t.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PENDING">PENDING</option>
          <option value="DISPOSED">DISPOSED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Generating report...</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Asset Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Purchase Cost</th>
                <th className="py-3 px-4 text-right">Annual Dep.</th>
                <th className="py-3 px-4 text-right">Accum. Dep.</th>
                <th className="py-3 px-4 text-right">Current NBV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.assetCode} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold">{r.assetCode}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{r.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{r.category}</td>
                  <td className="py-2.5 px-4">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {formatINR(r.purchaseCost)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {formatINR(r.annualDepreciation)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-rose-600">
                    {formatINR(r.accumulatedDepreciation)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-emerald-700">
                    {formatINR(r.netBookValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="hidden">
        <Download className="w-4 h-4" />
      </div>
    </div>
  );
}
