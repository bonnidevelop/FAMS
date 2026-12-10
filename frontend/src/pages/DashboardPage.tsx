import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  IndianRupee,
  TrendingDown,
  Wallet,
  Clock,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { api, formatINR } from '../api/client';

interface DashboardData {
  kpis: {
    totalActiveAssets: number;
    totalPurchaseValue: string;
    totalAccumulatedDepreciation: string;
    totalCurrentNbv: string;
    pendingApprovalsCount: number;
  };
  categoryBreakdown: Array<{
    categoryName: string;
    assetCount: number;
    purchaseValue: string;
    accumulatedDepreciation: string;
    currentNbv: string;
  }>;
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-500 py-10">Loading dashboard...</div>;
  }

  if (!data) {
    return <div className="text-sm text-rose-600 py-10">Failed to load dashboard data.</div>;
  }

  const { kpis, categoryBreakdown } = data;
  const chartData = categoryBreakdown.map((c) => ({
    name: c.categoryName,
    'Purchase Value': parseFloat(c.purchaseValue),
    'Current NBV': parseFloat(c.currentNbv),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Dashboard</h1>
          <p className="text-sm text-slate-500">
            Real-time fixed asset valuation & depreciation overview for ABC Private Limited
          </p>
        </div>
        {kpis.pendingApprovalsCount > 0 && (
          <Link
            to="/assets?status=PENDING"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium hover:bg-amber-100"
          >
            <Clock className="w-4 h-4" />
            {kpis.pendingApprovalsCount} Pending Approval{kpis.pendingApprovalsCount > 1 ? 's' : ''}
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Total Active Assets</span>
            <Package className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.totalActiveAssets}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Total Purchase Value</span>
            <IndianRupee className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(kpis.totalPurchaseValue)}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Accumulated Depreciation</span>
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
            {formatINR(kpis.totalAccumulatedDepreciation)}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Current Net Book Value</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">
            {formatINR(kpis.totalCurrentNbv)}
          </div>
        </div>
      </div>

      {/* Chart + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Category Valuation Comparison
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Purchase Value" fill="#1e293b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Current NBV" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Category-Wise Valuation Summary
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Count</th>
                  <th className="py-2.5 px-3 text-right">Purchase Cost</th>
                  <th className="py-2.5 px-3 text-right">Accum. Dep.</th>
                  <th className="py-2.5 px-3 text-right">Current NBV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryBreakdown.map((row) => (
                  <tr key={row.categoryName} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{row.categoryName}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{row.assetCount}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {formatINR(row.purchaseValue)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-rose-600">
                      {formatINR(row.accumulatedDepreciation)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-emerald-700">
                      {formatINR(row.currentNbv)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
