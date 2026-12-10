import { useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface AuditLogItem {
  id: number;
  entityType: string;
  entityId: number;
  action: string;
  createdAt: string;
  performedBy: { name: string; email: string; role: string };
}

export function AuditPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .get('/audit-logs')
      .then((res) => setLogs(res.data.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleBackup = async () => {
    const res = await api.get('/system/backup', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `fams_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs & System Backup</h1>
          <p className="text-sm text-slate-500">
            Immutable trail of all financial and administrative operations
          </p>
        </div>
        {user?.role === 'ADMIN' && (
          <button
            onClick={handleBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
          >
            <Database className="w-4 h-4" />
            Download DB Backup
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading audit logs...</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Performed By</th>
                <th className="py-3 px-4">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs">
                    {log.entityType} #{log.entityId}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">{log.action}</td>
                  <td className="py-2.5 px-4 text-slate-700">{log.performedBy.name}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-500">{log.performedBy.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
