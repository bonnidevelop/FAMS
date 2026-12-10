import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, X } from 'lucide-react';
import { api, formatINR } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';

interface AssetItem {
  id: number;
  assetCode: string;
  name: string;
  category: { id: number; name: string };
  purchaseCost: string;
  accumulatedDepreciation: string;
  currentNbv: string;
  status: string;
}

interface Category {
  id: number;
  name: string;
  defaultUsefulLifeYears: number;
}

export function AssetsPage() {
  const [searchParams] = useSearchParams();
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    assetCode: '',
    name: '',
    categoryId: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    capitalizationDate: new Date().toISOString().slice(0, 10),
    purchaseCost: '',
    residualValue: '',
    usefulLifeYears: 5,
  });
  const [error, setError] = useState('');

  const loadAssets = () => {
    setLoading(true);
    api
      .get('/assets', {
        params: {
          search: search || undefined,
          categoryId: categoryId || undefined,
          status: status || undefined,
          limit: 50,
        },
      })
      .then((res) => setAssets(res.data.data.items))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data.data));
  }, []);

  useEffect(() => {
    loadAssets();
  }, [search, categoryId, status]);

  const handleCategoryChange = (catId: string) => {
    const selected = categories.find((c) => c.id === Number(catId));
    setForm((prev) => ({
      ...prev,
      categoryId: catId,
      usefulLifeYears: selected ? selected.defaultUsefulLifeYears : prev.usefulLifeYears,
    }));
  };

  const costNum = parseFloat(form.purchaseCost) || 0;
  const resNum = parseFloat(form.residualValue) || 0;
  const lifeNum = Number(form.usefulLifeYears) || 1;
  const previewAnnual = costNum > resNum ? (costNum - resNum) / lifeNum : 0;
  const previewMonthly = previewAnnual / 12;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/assets', {
        ...form,
        categoryId: Number(form.categoryId),
        usefulLifeYears: Number(form.usefulLifeYears),
      });
      setModalOpen(false);
      setForm({
        assetCode: '',
        name: '',
        categoryId: '',
        purchaseDate: new Date().toISOString().slice(0, 10),
        capitalizationDate: new Date().toISOString().slice(0, 10),
        purchaseCost: '',
        residualValue: '',
        usefulLifeYears: 5,
      });
      loadAssets();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to register asset'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fixed Assets Register</h1>
          <p className="text-sm text-slate-500">
            Manage, search, and register fixed assets for ABC Private Limited
          </p>
        </div>
        <button
          onClick={() => {
            setError('');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Register Asset
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by code or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="REJECTED">REJECTED</option>
          <option value="DISPOSED">DISPOSED</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading assets...</div>
        ) : assets.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No assets match your filters.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Asset Code</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Purchase Cost</th>
                <th className="py-3 px-4 text-right">Accum. Dep.</th>
                <th className="py-3 px-4 text-right">Current NBV</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assets.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">
                    {a.assetCode}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">{a.name}</td>
                  <td className="py-3 px-4 text-slate-600">{a.category.name}</td>
                  <td className="py-3 px-4 text-right tabular-nums">
                    {formatINR(a.purchaseCost)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-rose-600">
                    {formatINR(a.accumulatedDepreciation)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums font-semibold text-emerald-700">
                    {formatINR(a.currentNbv)}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      to={`/assets/${a.id}`}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      View Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Register Asset Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Register New Fixed Asset</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Asset Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="AST-IT-004"
                    value={form.assetCode}
                    onChange={(e) => setForm({ ...form, assetCode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Category
                  </label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                  Asset Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Dell Latitude 5540 Laptop"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.purchaseDate}
                    onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Capitalization Date
                  </label>
                  <input
                    type="date"
                    required
                    value={form.capitalizationDate}
                    onChange={(e) => setForm({ ...form, capitalizationDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Purchase Cost (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={form.purchaseCost}
                    onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Residual Value (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.residualValue}
                    onChange={(e) => setForm({ ...form, residualValue: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Useful Life (Yrs)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={form.usefulLifeYears}
                    onChange={(e) => setForm({ ...form, usefulLifeYears: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Live Depreciation Preview */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between">
                <div>
                  <span className="text-slate-500">Est. Annual Depreciation: </span>
                  <strong className="text-slate-900 tabular-nums">{formatINR(previewAnnual)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Est. Monthly: </span>
                  <strong className="text-emerald-700 tabular-nums">{formatINR(previewMonthly)}</strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                >
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
