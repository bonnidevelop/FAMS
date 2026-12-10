import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, Trash2, X } from 'lucide-react';
import { api, formatINR } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

interface AssetDetail {
  id: number;
  assetCode: string;
  name: string;
  status: string;
  rejectionReason: string | null;
  purchaseDate: string;
  capitalizationDate: string;
  purchaseCost: string;
  residualValue: string;
  usefulLifeYears: number;
  category: { name: string };
  createdBy: { name: string };
  approvedBy: { name: string } | null;
  financials: {
    depreciableBase: string;
    annualDepreciation: string;
    monthlyDepreciation: string;
    accumulatedDepreciation: string;
    currentNbv: string;
  };
  depreciationSchedules: Array<{
    id: number;
    periodNumber: number;
    periodYear: number;
    periodMonth: number;
    depreciationAmount: string;
    accumulatedDepreciation: string;
    netBookValue: string;
  }>;
  disposal: {
    disposalDate: string;
    saleValue: string;
    nbvAtDisposal: string;
    gainLoss: string;
    remarks: string | null;
  } | null;
  auditLogs: Array<{
    id: number;
    action: string;
    createdAt: string;
    performedBy: { name: string; role: string };
  }>;
}

export function AssetDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const [disposeOpen, setDisposeOpen] = useState(false);
  const [disposalDate, setDisposalDate] = useState(new Date().toISOString().slice(0, 10));
  const [saleValue, setSaleValue] = useState('');
  const [remarks, setRemarks] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get(`/assets/${id}`)
      .then((res) => setAsset(res.data.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  const canApprove = user?.role === 'FINANCE_MANAGER' || user?.role === 'ADMIN';

  const handleApprove = async () => {
    setActionError('');
    try {
      await api.patch(`/assets/${id}/approve`);
      load();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Approval failed'
      );
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    try {
      await api.patch(`/assets/${id}/reject`, { rejectionReason });
      setRejectOpen(false);
      load();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Rejection failed'
      );
    }
  };

  const handleDispose = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    try {
      await api.post(`/assets/${id}/dispose`, { disposalDate, saleValue, remarks });
      setDisposeOpen(false);
      load();
    } catch (err: unknown) {
      setActionError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Disposal failed'
      );
    }
  };

  if (loading) return <div className="text-sm text-slate-500 py-10">Loading asset details...</div>;
  if (!asset) return <div className="text-sm text-rose-600 py-10">Asset not found.</div>;

  const estGainLoss = (parseFloat(saleValue) || 0) - parseFloat(asset.financials.currentNbv);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/assets"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">{asset.name}</h1>
              <StatusBadge status={asset.status} />
            </div>
            <p className="text-xs text-slate-500 font-mono">
              {asset.assetCode} • {asset.category.name} • Life: {asset.usefulLifeYears} yrs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {asset.status === 'PENDING' && canApprove && (
            <>
              <button
                onClick={handleApprove}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve Asset
              </button>
              <button
                onClick={() => setRejectOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
            </>
          )}
          {asset.status === 'APPROVED' && (
            <button
              onClick={() => setDisposeOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Dispose Asset
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {actionError}
        </div>
      )}

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase font-semibold">Purchase Cost</div>
          <div className="mt-1 text-lg font-bold tabular-nums">{formatINR(asset.purchaseCost)}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase font-semibold">Residual Value</div>
          <div className="mt-1 text-lg font-bold tabular-nums">{formatINR(asset.residualValue)}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase font-semibold">Annual / Monthly</div>
          <div className="mt-1 text-sm font-bold tabular-nums">
            {formatINR(asset.financials.annualDepreciation)} /{' '}
            {formatINR(asset.financials.monthlyDepreciation)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase font-semibold">Accumulated Dep.</div>
          <div className="mt-1 text-lg font-bold text-rose-600 tabular-nums">
            {formatINR(asset.financials.accumulatedDepreciation)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase font-semibold">Current NBV</div>
          <div className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
            {formatINR(asset.financials.currentNbv)}
          </div>
        </div>
      </div>

      {asset.disposal && (
        <div className="bg-slate-100 border border-slate-300 rounded-xl p-4 flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-slate-500">Disposal Date: </span>
            <strong>{asset.disposal.disposalDate.slice(0, 10)}</strong>
          </div>
          <div>
            <span className="text-slate-500">Sale Value: </span>
            <strong className="tabular-nums">{formatINR(asset.disposal.saleValue)}</strong>
          </div>
          <div>
            <span className="text-slate-500">NBV at Disposal: </span>
            <strong className="tabular-nums">{formatINR(asset.disposal.nbvAtDisposal)}</strong>
          </div>
          <div>
            <span className="text-slate-500">Gain / (Loss): </span>
            <strong
              className={`tabular-nums ${
                parseFloat(asset.disposal.gainLoss) >= 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {formatINR(asset.disposal.gainLoss)}
            </strong>
          </div>
        </div>
      )}

      {/* Monthly Depreciation Schedule */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Monthly Depreciation Schedule ({asset.depreciationSchedules.length} periods)
          </h2>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {asset.depreciationSchedules.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              Schedule will be generated once the asset is approved.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Period #</th>
                  <th className="py-2.5 px-4">Year / Month</th>
                  <th className="py-2.5 px-4 text-right">Depreciation</th>
                  <th className="py-2.5 px-4 text-right">Accumulated Dep.</th>
                  <th className="py-2.5 px-4 text-right">Net Book Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {asset.depreciationSchedules.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2 px-4 tabular-nums">{row.periodNumber}</td>
                    <td className="py-2 px-4 tabular-nums">
                      {row.periodYear}-{String(row.periodMonth).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-4 text-right tabular-nums">
                      {formatINR(row.depreciationAmount)}
                    </td>
                    <td className="py-2 px-4 text-right tabular-nums text-rose-600">
                      {formatINR(row.accumulatedDepreciation)}
                    </td>
                    <td className="py-2 px-4 text-right tabular-nums font-medium text-emerald-700">
                      {formatINR(row.netBookValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Audit History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Audit History</h2>
        <div className="space-y-2.5">
          {asset.auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between text-xs py-2 border-b border-slate-100 last:border-0"
            >
              <div>
                <span className="font-semibold text-slate-800">{log.action}</span> by{' '}
                <span className="text-slate-700">{log.performedBy.name}</span> (
                {log.performedBy.role})
              </div>
              <div className="text-slate-400 tabular-nums">
                {new Date(log.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reject Modal */}
      {rejectOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Reject Asset</h3>
              <button onClick={() => setRejectOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleReject} className="space-y-4">
              <textarea
                required
                rows={3}
                placeholder="Enter rejection reason..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispose Modal */}
      {disposeOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Dispose Asset</h3>
              <button onClick={() => setDisposeOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleDispose} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Disposal Date
                </label>
                <input
                  type="date"
                  required
                  value={disposalDate}
                  onChange={(e) => setDisposalDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Sale Value (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={saleValue}
                  onChange={(e) => setSaleValue(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Remarks
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between">
                <span>Est. Gain / (Loss) vs Current NBV:</span>
                <strong
                  className={`tabular-nums ${
                    estGainLoss >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatINR(estGainLoss)}
                </strong>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDisposeOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium cursor-pointer"
                >
                  Confirm Disposal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
