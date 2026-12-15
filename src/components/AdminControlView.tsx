import { Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LanguageToggle, formatIstDateTime, useLanguage } from '../i18n/LanguageContext';
import type {
  AdminOverviewResponse,
  AdminStatusResponse,
  AlertStatus,
  ContactStatus,
  EscortStatus,
  IncidentStatus,
} from '../types';

interface AdminControlViewProps {
  onGlobalRefresh: () => void;
}

export function AdminControlView({ onGlobalRefresh }: AdminControlViewProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(true);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'alerts' | 'incidents' | 'cameras' | 'escorts' | 'messages'>(
    'alerts',
  );
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    void checkStatus();
  }, []);

  async function checkStatus() {
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/status');
      if (res.ok) {
        const data = (await res.json()) as AdminStatusResponse;
        setStatus(data);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function fetchAdminOverview(authToken: string) {
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as AdminOverviewResponse;
      setOverview(data);
      const drafts: Record<string, string> = {};
      for (const inc of data.incidents) {
        drafts[inc.id] = inc.adminNote;
      }
      setNoteDrafts(drafts);
    } catch {
      // Ignore transient error
    }
  }

  async function handleClaimAdmin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.length < 8) {
      setAuthError(
        isHi ? 'कम से कम 8 अक्षरों का पासवर्ड चुनें।' : 'Choose a password with at least 8 characters.',
      );
      return;
    }
    if (passwordInput !== confirmPassword) {
      setAuthError(isHi ? 'पासवर्ड मेल नहीं खा रहे हैं।' : 'Passwords do not match.');
      return;
    }
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not claim admin access.');
        return;
      }
      setToken(data.token);
      setPasswordInput('');
      setConfirmPassword('');
      await checkStatus();
      await fetchAdminOverview(data.token);
    } catch {
      setAuthError('Network error while setting admin password.');
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid password.');
        return;
      }
      setToken(data.token);
      setPasswordInput('');
      await fetchAdminOverview(data.token);
    } catch {
      setAuthError('Network error while signing in.');
    }
  }

  async function handleLogout() {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    setToken(null);
    setOverview(null);
  }

  async function updateAlert(id: string, nextStatus: AlertStatus, assignedUnitId?: string | null) {
    if (!token) return;
    setFeedback('');
    const res = await fetch(`/api/admin/alerts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus, assignedUnitId }),
    });
    if (res.ok) {
      setFeedback(isHi ? 'अलर्ट स्थिति अपडेट की गई।' : 'Alert status updated.');
      await fetchAdminOverview(token);
      onGlobalRefresh();
    }
  }

  async function updateIncident(id: string, nextStatus: IncidentStatus) {
    if (!token) return;
    setFeedback('');
    const res = await fetch(`/api/admin/incidents/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus, adminNote: noteDrafts[id] ?? '' }),
    });
    if (res.ok) {
      setFeedback(isHi ? 'घटना कार्रवाई अपडेट की गई।' : 'Incident triage updated.');
      await fetchAdminOverview(token);
      onGlobalRefresh();
    }
  }

  async function toggleCameraField(
    id: string,
    patch: { aiTracking?: boolean; nightVision?: boolean; sirenActive?: boolean; status?: string },
  ) {
    if (!token) return;
    const res = await fetch(`/api/admin/cameras/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setFeedback(isHi ? 'कैमरा सेटिंग्स सहेजी गईं।' : 'Surveillance camera settings saved.');
      await fetchAdminOverview(token);
      onGlobalRefresh();
    }
  }

  async function updateEscort(id: string, nextStatus: EscortStatus, assignedUnit: string) {
    if (!token) return;
    const res = await fetch(`/api/admin/escorts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus, assignedUnit }),
    });
    if (res.ok) {
      setFeedback(isHi ? 'एस्कॉर्ट असाइनमेंट अपडेट किया गया।' : 'Escort assignment updated.');
      await fetchAdminOverview(token);
    }
  }

  async function updateContactStatus(id: string, nextStatus: ContactStatus) {
    if (!token) return;
    const res = await fetch(`/api/admin/contacts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setFeedback(isHi ? 'संदेश स्थिति अपडेट की गई।' : 'Message status updated.');
      await fetchAdminOverview(token);
    }
  }

  if (authLoading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center text-sm text-slate-600">
        {isHi ? 'डिस्पैच प्राधिकरण स्थिति जाँची जा रही है...' : 'Checking dispatch authorization status...'}
      </div>
    );
  }

  if (!token) {
    const needsFirstRunSetup = status && !status.configured;

    return (
      <div className="max-w-md mx-auto px-4 py-12 space-y-4">
        <div className="flex justify-end">
          <LanguageToggle />
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-7 space-y-6">
          <div className="space-y-1.5">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900 mb-3">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-950">
              {needsFirstRunSetup
                ? isHi
                  ? 'एडमिन डिस्पैच नियंत्रण सेट करें'
                  : 'Initialize Admin Dispatch Control'
                : isHi
                  ? 'एडमिन डिस्पैच साइन इन'
                  : 'Admin Dispatch Sign In'}
            </h1>
            <p className="text-sm text-slate-600">
              {needsFirstRunSetup
                ? isHi
                  ? 'डिस्पैच नियंत्रण लॉक करने के लिए अपना पहला एडमिन पासवर्ड सेट करें।'
                  : 'Set your first-run admin password to lock dispatch controls. It is hashed securely on the server.'
                : isHi
                  ? 'SOS अलर्ट, घटना समीक्षा और कैमरा सायरन प्रबंधित करने के लिए एडमिन पासवर्ड दर्ज करें।'
                  : 'Enter the admin dispatch password to manage SOS alerts, incident triage, and camera sirens.'}
            </p>
          </div>

          {authError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {authError}
            </p>
          )}

          {needsFirstRunSetup ? (
            <form onSubmit={(e) => void handleClaimAdmin(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'एडमिन पासवर्ड बनाएँ (न्यूनतम 8 अक्षर)' : 'Create Admin Password (min 8 chars)'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                {isHi ? 'एडमिन एक्सेस सेट करें' : 'Claim Admin Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'एडमिन पासवर्ड' : 'Admin Password'}
                </label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                {isHi ? 'नियंत्रण कक्ष खोलें' : 'Unlock Dispatch Center'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isHi ? 'प्रमाणित डिस्पैच सत्र (IST)' : 'Authenticated Dispatch Session (IST)'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {isHi ? 'एडमिन नियंत्रण व आपातकालीन डिस्पैच' : 'Admin Control & Emergency Dispatch'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageToggle />
          <button
            type="button"
            onClick={() => void fetchAdminOverview(token)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {isHi ? 'रीफ़्रेश' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> {isHi ? 'साइन आउट' : 'Sign Out'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Segmented Control Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
        {(
          [
            ['alerts', `${isHi ? 'SOS कतार' : 'SOS Queue'} (${overview?.alerts.length ?? 0})`],
            ['incidents', `${isHi ? 'शिकायतें' : 'Incidents'} (${overview?.incidents.length ?? 0})`],
            ['cameras', `${isHi ? 'कैमरा नोड्स' : 'Camera Nodes'} (${overview?.cameras.length ?? 0})`],
            ['escorts', `${isHi ? 'एस्कॉर्ट' : 'Escorts'} (${overview?.escorts.length ?? 0})`],
            ['messages', `${isHi ? 'संदेश' : 'Inquiries'} (${overview?.contacts.length ?? 0})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === key
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SOS Queue */}
      {activeTab === 'alerts' && (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {!overview || overview.alerts.length === 0 ? (
            <p className="p-8 text-sm text-slate-500">
              {isHi ? 'अभी तक कोई SOS अलर्ट नहीं आया है।' : 'No SOS panic alerts have been triggered yet.'}
            </p>
          ) : (
            overview.alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-bold text-slate-950 tabular-nums">
                      {alert.code}
                    </span>
                    <span className="text-xs font-semibold text-rose-700">{alert.status}</span>
                    <span className="text-xs text-slate-500">
                      {alert.mode === 'silent' ? 'Silent Discreet' : 'Loud Siren'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">
                    Reporter: <span className="font-semibold">{alert.reporterName}</span> · Phone:{' '}
                    <span className="font-mono tabular-nums">{alert.phone}</span>
                  </p>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    {alert.sector} · GPS {alert.lat}, {alert.lng} ·{' '}
                    {formatIstDateTime(alert.createdAt)}
                  </p>
                  {alert.note && <p className="text-xs text-slate-700">Note: {alert.note}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={alert.assignedUnitId ?? ''}
                    onChange={(e) =>
                      void updateAlert(alert.id, 'Dispatched', e.target.value || null)
                    }
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                  >
                    <option value="">Assign Patrol Unit...</option>
                    {overview.patrolUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.callSign} ({u.officerName})
                      </option>
                    ))}
                  </select>

                  {(['Acknowledged', 'Dispatched', 'Resolved'] as AlertStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void updateAlert(alert.id, st, alert.assignedUnitId)}
                      className="px-3 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-xs font-semibold cursor-pointer"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Incident Reports Triage */}
      {activeTab === 'incidents' && overview && (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {overview.incidents.map((inc) => (
            <div key={inc.id} className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-950">
                  <span className="font-mono tabular-nums mr-2">{inc.caseId}</span>
                  {inc.category} · {inc.sector}
                </p>
                <span className="text-xs text-slate-500">
                  Severity: {inc.severity} · Reporter:{' '}
                  {inc.anonymous ? 'Anonymous' : `${inc.reporterName} (${inc.reporterContact || 'No contact'})`}
                </span>
              </div>

              <p className="text-sm text-slate-700">{inc.description}</p>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={noteDrafts[inc.id] ?? ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [inc.id]: e.target.value }))
                  }
                  placeholder="Officer response / action note..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {(['Investigating', 'Patrol Dispatched', 'Resolved'] as IncidentStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void updateIncident(inc.id, st)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                          inc.status === st
                            ? 'bg-slate-950 text-white border-slate-950'
                            : 'border-slate-300 text-slate-800 hover:border-slate-900'
                        }`}
                      >
                        {st}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Camera & Remote Siren Control */}
      {activeTab === 'cameras' && overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {overview.cameras.map((cam) => (
            <div
              key={cam.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-slate-500">{cam.code}</p>
                  <h3 className="text-base font-semibold text-slate-950">{cam.name}</h3>
                  <p className="text-xs text-slate-600">
                    {cam.sector} · Lighting {cam.lightingLux} lx
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    cam.status === 'Alerting' ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {cam.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    void toggleCameraField(cam.id, { aiTracking: !cam.aiTracking })
                  }
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    cam.aiTracking
                      ? 'bg-slate-950 text-white border-slate-950'
                      : 'border-slate-300 text-slate-700'
                  }`}
                >
                  Tracking: {cam.aiTracking ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void toggleCameraField(cam.id, { nightVision: !cam.nightVision })
                  }
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    cam.nightVision
                      ? 'bg-slate-950 text-white border-slate-950'
                      : 'border-slate-300 text-slate-700'
                  }`}
                >
                  Night Vision: {cam.nightVision ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void toggleCameraField(cam.id, {
                      sirenActive: !cam.sirenActive,
                      status: !cam.sirenActive ? 'Alerting' : 'Streaming',
                    })
                  }
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    cam.sirenActive
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'border-rose-300 text-rose-700 hover:bg-rose-50'
                  }`}
                >
                  {cam.sirenActive ? 'Stop Sector Siren' : 'Trigger Sector Siren'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Escorts */}
      {activeTab === 'escorts' && overview && (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {overview.escorts.map((esc) => (
            <div
              key={esc.id}
              className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-semibold text-slate-950">
                  <span className="font-mono tabular-nums mr-2">{esc.ticketId}</span>
                  {esc.requesterName} · <span className="font-mono">{esc.phone}</span>
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {esc.fromSector} → {esc.toSector} · Time: {esc.scheduledTime} IST · Status:{' '}
                  {esc.status}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void updateEscort(esc.id, 'Assigned', 'Shakti-01')}
                  className="px-3 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Assign Shakti-01
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void updateEscort(esc.id, 'Completed', esc.assignedUnit ?? 'Shakti-01')
                  }
                  className="px-3 py-2 rounded-xl bg-slate-950 text-white text-xs font-semibold cursor-pointer"
                >
                  Mark Completed
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Contact Messages */}
      {activeTab === 'messages' && overview && (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {overview.contacts.map((msg) => (
            <div key={msg.id} className="p-6 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-950">
                  {msg.subject} — {msg.name} ({msg.email})
                </p>
                <span className="text-xs font-semibold text-slate-600">{msg.status}</span>
              </div>
              <p className="text-sm text-slate-700">{msg.message}</p>
              <div className="pt-2 flex gap-2">
                {(['Reviewed', 'Responded'] as ContactStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void updateContactStatus(msg.id, st)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
