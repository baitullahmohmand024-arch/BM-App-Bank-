import { AlertTriangle, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useToast } from '../../context/ToastContext';
import { formatBytes, formatTimestamp, truncateHash } from '../../lib/utils';
import { savePlatformSettings, updateContactMessageStatus } from '../../services/appsService';
import { deleteStoredApkAdmin } from '../../services/uploadService';
import type {
  AuditLogRecord,
  ContactMessageRecord,
  PlatformSettingsRecord,
  UploadedApkResponse,
} from '../../types';

interface SecurityPanelProps {
  storedApks: UploadedApkResponse[];
  auditLogs: AuditLogRecord[];
  maxApkMb: number;
  onRefresh: () => Promise<void>;
}

export function AdminSecurityPanel({
  storedApks,
  auditLogs,
  maxApkMb,
  onRefresh,
}: SecurityPanelProps) {
  const { showToast } = useToast();

  const handleDeleteApk = async (apkId: string) => {
    try {
      await deleteStoredApkAdmin(apkId);
      showToast('APK binary removed from server storage.', 'success');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove binary.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
          Security, Quarantine &amp; Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Inspect stored APK binaries, manage quarantined packages, and review immutable administrator activity.
          Maximum configured APK upload size: <span className="font-mono">{maxApkMb} MB</span>.
        </p>
      </div>

      {/* Binary Storage & Quarantine Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
        <h2 className="text-base font-bold text-[#071426] dark:text-white">
          Stored APK Binaries ({storedApks.length})
        </h2>
        {storedApks.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No APK binaries have been uploaded to server storage yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-4">File</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Size</th>
                  <th className="py-2 pr-4">SHA-256</th>
                  <th className="py-2 pr-4">Findings</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {storedApks.map((apk) => (
                  <tr key={apk.apkId}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#152238] dark:text-white">{apk.originalFileName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{apk.apkId.slice(0, 8)}…</p>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {apk.scanStatus === 'clean' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="h-3.5 w-3.5" /> Clean
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" /> Quarantined
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {formatBytes(apk.sizeBytes)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {truncateHash(apk.sha256)}
                    </td>
                    <td className="py-3 pr-4 max-w-xs text-xs text-slate-600 dark:text-slate-300">
                      {apk.scanFindings[0] || '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteApk(apk.apkId)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
        <h2 className="text-base font-bold text-[#071426] dark:text-white">Immutable Audit Log</h2>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No audit entries recorded yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-[#152238] dark:text-white">{log.summary}</p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {log.action} · {log.actorEmail}
                  </p>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {formatTimestamp(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface MessagesPanelProps {
  messages: ContactMessageRecord[];
  onRefresh: () => Promise<void>;
}

export function AdminMessagesPanel({ messages, onRefresh }: MessagesPanelProps) {
  const { showToast } = useToast();

  const handleStatus = async (id: string, status: 'new' | 'reviewed' | 'resolved') => {
    try {
      await updateContactMessageStatus(id, status);
      showToast(`Marked message as ${status}.`, 'success');
      await onRefresh();
    } catch {
      showToast('Failed to update message status.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
          Contact &amp; Security Inquiries
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Submitted inquiries are isolated from public access and visible only to verified administrators.
        </p>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 dark:border-white/15 dark:bg-[#10213B] dark:text-slate-400">
          No messages received yet.
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-base font-bold text-[#071426] dark:text-white">{msg.subject}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {msg.name} ({msg.email}) · {msg.inquiryType} · {formatTimestamp(msg.createdAt)}
                  </p>
                </div>
                <select
                  value={msg.status}
                  onChange={(e) =>
                    void handleStatus(msg.id, e.target.value as 'new' | 'reviewed' | 'resolved')
                  }
                  className="rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#152238] dark:border-white/15 dark:bg-[#071426] dark:text-white"
                >
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {msg.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface SettingsPanelProps {
  initialSettings: PlatformSettingsRecord | null;
  onSaved: () => Promise<void>;
}

export function AdminSettingsPanel({ initialSettings, onSaved }: SettingsPanelProps) {
  const { showToast } = useToast();
  const [platformName, setPlatformName] = useState(initialSettings?.platformName || 'BM Apps');
  const [supportEmail, setSupportEmail] = useState(initialSettings?.supportEmail || 'support@bmapps.com');
  const [maxApkSizeMb, setMaxApkSizeMb] = useState(String(initialSettings?.maxApkSizeMb || 250));
  const [quarantineOnWarning, setQuarantineOnWarning] = useState(
    initialSettings?.quarantineOnWarning ?? true
  );
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePlatformSettings({
        platformName: platformName.trim() || 'BM Apps',
        supportEmail: supportEmail.trim() || 'support@bmapps.com',
        maxApkSizeMb: Math.min(Math.max(Number.parseInt(maxApkSizeMb, 10) || 250, 10), 1024),
        quarantineOnWarning,
      });
      showToast('Platform settings saved.', 'success');
      await onSaved();
    } catch {
      showToast('Failed to save platform settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
          Platform Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Configure public distribution metadata and security policy preferences.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Platform Name
          </label>
          <input
            type="text"
            value={platformName}
            onChange={(e) => setPlatformName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Support Email
          </label>
          <input
            type="email"
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Policy Max APK Size (MB)
          </label>
          <input
            type="number"
            min={10}
            max={1024}
            value={maxApkSizeMb}
            onChange={(e) => setMaxApkSizeMb(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={quarantineOnWarning}
            onChange={(e) => setQuarantineOnWarning(e.target.checked)}
            className="h-4 w-4 accent-[#E9B84C]"
          />
          Quarantine APKs automatically when structural warnings are detected
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#10213B] disabled:opacity-60 dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]"
      >
        <CheckCircle2 className="h-4 w-4" />
        {saving ? 'Saving...' : 'Save Settings'}
      </button>
    </form>
  );
}
