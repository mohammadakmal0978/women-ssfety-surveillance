import type { User } from 'firebase/auth';
import {
  CloudUpload,
  ExternalLink,
  FileArchive,
  FolderOpen,
  HardDrive,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PublicIncidentReport } from '../types';
import {
  clearCachedGoogleToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from '../utils/googleAuth';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

type PendingMutation =
  | { type: 'delete'; file: DriveFileItem }
  | { type: 'rename'; file: DriveFileItem; nextName: string };

interface GoogleDriveVaultProps {
  incidents?: PublicIncidentReport[];
}

function formatBytes(raw?: string): string {
  if (!raw) return '—';
  const bytes = Number(raw);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function GoogleDriveVault({ incidents = [] }: GoogleDriveVaultProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<DriveFileItem | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (token && !needsAuth) {
      void loadDriveFiles(token);
    }
  }, [token, needsAuth]);

  async function handleLogin() {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setApiError(null);
    try {
      const result = await googleSignIn();
      setToken(result.accessToken);
      setUser(result.user);
      setNeedsAuth(false);
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleLogout() {
    await googleSignOut();
    setToken(null);
    setUser(null);
    setFiles([]);
    setNeedsAuth(true);
    setStatusMessage(null);
  }

  async function loadDriveFiles(activeToken: string) {
    setLoadingFiles(true);
    setApiError(null);
    try {
      const params = new URLSearchParams({
        pageSize: '25',
        orderBy: 'modifiedTime desc',
        q: 'trashed = false',
        fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
      });
      const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        clearCachedGoogleToken();
        setToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google Drive session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        setApiError('Unable to load files from Google Drive. Check Drive permissions and retry.');
        return;
      }
      const data = (await res.json()) as { files?: DriveFileItem[] };
      setFiles(Array.isArray(data.files) ? data.files : []);
    } catch {
      setApiError('Network error while contacting Google Drive.');
    } finally {
      setLoadingFiles(false);
    }
  }

  async function uploadMultipartToDrive(
    activeToken: string,
    metadata: { name: string; mimeType: string; description?: string },
    content: Blob,
  ): Promise<boolean> {
    const boundary = `hersignal_${Date.now()}`;
    const metaPart = JSON.stringify(metadata);
    const body = new Blob(
      [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaPart}\r\n`,
        `--${boundary}\r\nContent-Type: ${metadata.mimeType}\r\n\r\n`,
        content,
        `\r\n--${boundary}--`,
      ],
      { type: `multipart/related; boundary=${boundary}` },
    );

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    );

    if (res.status === 401) {
      clearCachedGoogleToken();
      setToken(null);
      setNeedsAuth(true);
      setAuthNotice('Your Google Drive session expired. Please sign in again.');
      return false;
    }
    return res.ok;
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token) return;

    setUploading(true);
    setStatusMessage(null);
    setApiError(null);
    try {
      const ok = await uploadMultipartToDrive(
        token,
        {
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          description: 'Uploaded from HerSignal Safety Evidence Vault',
        },
        file,
      );
      if (!ok) {
        setApiError(`Failed to upload "${file.name}" to Google Drive.`);
        return;
      }
      setStatusMessage(`Uploaded "${file.name}" to Google Drive.`);
      await loadDriveFiles(token);
    } catch {
      setApiError('Upload failed due to a network error.');
    } finally {
      setUploading(false);
    }
  }

  async function handleExportIncidentsToDrive() {
    if (!token) return;
    setUploading(true);
    setStatusMessage(null);
    setApiError(null);
    try {
      const stamp = new Date().toISOString().slice(0, 16).replace(':', '-');
      const fileName = `HerSignal-Incident-Log-${stamp}.json`;
      const payload = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          source: 'HerSignal Women Safety Surveillance',
          totalReports: incidents.length,
          incidents,
        },
        null,
        2,
      );
      const ok = await uploadMultipartToDrive(
        token,
        {
          name: fileName,
          mimeType: 'application/json',
          description: 'HerSignal incident log snapshot',
        },
        new Blob([payload], { type: 'application/json' }),
      );
      if (!ok) {
        setApiError('Could not save incident log snapshot to Google Drive.');
        return;
      }
      setStatusMessage(`Saved "${fileName}" to your Google Drive.`);
      await loadDriveFiles(token);
    } catch {
      setApiError('Network error while backing up incident log.');
    } finally {
      setUploading(false);
    }
  }

  async function confirmAndExecuteMutation() {
    if (!pendingMutation || !token) return;
    setMutating(true);
    setApiError(null);
    setStatusMessage(null);

    try {
      if (pendingMutation.type === 'delete') {
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pendingMutation.file.id)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.status === 401) {
          clearCachedGoogleToken();
          setToken(null);
          setNeedsAuth(true);
          return;
        }
        if (!res.ok) {
          setApiError(`Could not delete "${pendingMutation.file.name}".`);
          return;
        }
        setStatusMessage(`Deleted "${pendingMutation.file.name}" from Google Drive.`);
      } else if (pendingMutation.type === 'rename') {
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pendingMutation.file.id)}`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ name: pendingMutation.nextName }),
          },
        );
        if (res.status === 401) {
          clearCachedGoogleToken();
          setToken(null);
          setNeedsAuth(true);
          return;
        }
        if (!res.ok) {
          setApiError(`Could not rename "${pendingMutation.file.name}".`);
          return;
        }
        setStatusMessage(`Renamed file to "${pendingMutation.nextName}".`);
        setRenameTarget(null);
      }
      await loadDriveFiles(token);
    } catch {
      setApiError('Network error while updating Google Drive.');
    } finally {
      setMutating(false);
      setPendingMutation(null);
    }
  }

  if (isCheckingAuth) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-600">Checking Google Drive connection...</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 max-w-2xl mx-auto space-y-6">
        <div className="space-y-2">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center mb-3">
            <HardDrive className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-slate-950">
            Connect Google Drive Evidence Vault
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in with your Google account to upload incident evidence photos or audio, back up
            HerSignal safety incident logs directly to Google Drive, and browse or manage your saved
            Drive files.
          </p>
        </div>

        {authNotice && (
          <p
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            {authNotice}
          </p>
        )}

        <div className="pt-2 flex flex-wrap items-center gap-4">
          <GoogleSignInButton
            onClick={() => void handleLogin()}
            disabled={isLoggingIn}
            label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
          />
          <span className="text-xs text-slate-500">
            Access tokens stay strictly in memory for this session.
          </span>
        </div>
      </div>
    );
  }

  const filteredFiles = files.filter((f) =>
    f.name.toLowerCase().includes(searchTerm.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* Connected Account Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-emerald-700">Google Drive Connected</p>
          <p className="text-base font-semibold text-slate-950">
            {user?.displayName || 'Google Workspace Account'}
            {user?.email ? (
              <span className="text-xs font-normal text-slate-500 ml-2">{user.email}</span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            onChange={(e) => void handleFileSelect(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CloudUpload className="w-4 h-4" />
            {uploading ? 'Uploading...' : 'Upload Evidence File'}
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => void handleExportIncidentsToDrive()}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:border-slate-900 bg-white text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileArchive className="w-4 h-4" />
            Backup Incident Log
          </button>

          <button
            type="button"
            disabled={loadingFiles}
            onClick={() => token && void loadDriveFiles(token)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-rose-600 hover:text-rose-700 bg-white text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Disconnect
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          {statusMessage}
        </div>
      )}

      {apiError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-4"
        >
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => token && void loadDriveFiles(token)}
            className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-800 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search + File List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter your Google Drive files by name..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filteredFiles.length} Files Shown
          </span>
        </div>

        {loadingFiles ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">No Drive files found</p>
            <p className="text-xs text-slate-500">
              Upload an evidence file or back up your incident logs to store them in Google Drive.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredFiles.map((file) => (
              <div
                key={file.id}
                className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-slate-950 truncate">{file.name}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {formatBytes(file.size)} ·{' '}
                    {file.modifiedTime
                      ? new Date(file.modifiedTime).toLocaleString()
                      : 'Modified recently'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isSafeHttpsUrl(file.webViewLink) && (
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-slate-900 text-xs font-semibold text-slate-800 inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenameTarget(file);
                      setRenameDraft(file.name);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-slate-900 text-xs font-semibold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingMutation({ type: 'delete', file })}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 hover:border-rose-600 text-xs font-semibold text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rename Input Dialog */}
      {renameTarget && !pendingMutation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rename Google Drive file"
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-slate-950">Rename Drive File</h3>
            <input
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!renameDraft.trim()}
                onClick={() =>
                  setPendingMutation({
                    type: 'rename',
                    file: renameTarget,
                    nextName: renameDraft.trim(),
                  })
                }
                className="px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold cursor-pointer"
              >
                Review Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory User Confirmation Dialog for Drive Mutations */}
      {pendingMutation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Google Drive change"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-slate-950">
              {pendingMutation.type === 'delete'
                ? 'Delete file from Google Drive?'
                : 'Update file name in Google Drive?'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pendingMutation.type === 'delete'
                ? `Are you sure you want to permanently delete "${pendingMutation.file.name}" from your Google Drive? This action cannot be undone.`
                : `Confirm renaming "${pendingMutation.file.name}" to "${pendingMutation.nextName}" in your Google Drive.`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingMutation(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void confirmAndExecuteMutation()}
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer ${
                  pendingMutation.type === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-slate-950 hover:bg-slate-800'
                }`}
              >
                {mutating
                  ? 'Applying...'
                  : pendingMutation.type === 'delete'
                    ? 'Confirm Delete'
                    : 'Confirm Rename'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
