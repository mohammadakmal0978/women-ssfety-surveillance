import { ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SECTOR_OPTIONS } from '../data/assets';
import { LanguageToggle, useLanguage } from '../i18n/LanguageContext';
import type { DashboardOverview, EscortRequest } from '../types';
import { IndiaGoogleMapPanel } from './IndiaGoogleMapPanel';

interface SurveillanceViewProps {
  overview: DashboardOverview | null;
  onRefresh: () => void;
}

export function SurveillanceView({ overview, onRefresh }: SurveillanceViewProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [showTacticalGrid, setShowTacticalGrid] = useState(false);

  const [escorts, setEscorts] = useState<Omit<EscortRequest, 'phone'>[]>([]);
  const [escortName, setEscortName] = useState('');
  const [escortPhone, setEscortPhone] = useState('');
  const [fromSector, setFromSector] = useState<string>(SECTOR_OPTIONS[0]);
  const [toSector, setToSector] = useState<string>(SECTOR_OPTIONS[1]);
  const [scheduledTime, setScheduledTime] = useState('21:30');
  const [escortMsg, setEscortMsg] = useState('');

  useEffect(() => {
    void fetchEscorts();
    const poll = window.setInterval(onRefresh, 6000);
    return () => clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchEscorts() {
    try {
      const res = await fetch('/api/escorts');
      if (!res.ok) return;
      const data = (await res.json()) as { escorts: Omit<EscortRequest, 'phone'>[] };
      setEscorts(data.escorts);
    } catch {
      // Ignore
    }
  }

  async function submitEscort(e: React.FormEvent) {
    e.preventDefault();
    setEscortMsg('');
    try {
      const res = await fetch('/api/escorts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterName: escortName,
          phone: escortPhone,
          fromSector,
          toSector,
          scheduledTime,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEscortMsg(data.error || 'Failed to schedule escort.');
        return;
      }
      setEscorts((prev) => [data.escort, ...prev]);
      setEscortName('');
      setEscortPhone('');
      setEscortMsg(
        isHi
          ? `एस्कॉर्ट टिकट ${data.escort.ticketId} डिस्पैच के लिए बुक हो गया।`
          : `Escort ticket ${data.escort.ticketId} scheduled for dispatch.`,
      );
    } catch {
      setEscortMsg('Network error while requesting safe walk escort.');
    }
  }

  const patrolUnits = overview?.patrolUnits ?? [];
  const safeZones = overview?.safeZones ?? [];
  const activeAlerts = overview?.activeAlerts ?? [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {isHi
              ? 'संपूर्ण भारत लाइव GPS मानचित्र · 28 राज्य · 8 केंद्र शासित प्रदेश · कोलकाता सटीक दृश्य'
              : 'All-India Live GPS Map · 28 States · 8 Union Territories · Kolkata 12-Zone Precision'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {isHi ? 'भारत लाइव GPS व सुरक्षा निगरानी' : 'Live India GPS Map & Patrol Telemetry'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isHi
              ? 'भारत के सभी 28 राज्यों व 8 केंद्र शासित प्रदेशों को देखें, कोलकाता के 12 प्रमुख जोन या 4,000+ शहर/कस्बे खोजें, अपना लाइव GPS पिन करें और शक्ति पैट्रोल कवरेज देखें।'
              : 'Browse all 28 Indian States and 8 Union Territories, jump straight to Kolkata 12 precision zones or search 4,000+ cities and towns, lock live GPS, and track Shakti patrols.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <LanguageToggle />
          <button
            type="button"
            onClick={() => setShowTacticalGrid((v) => !v)}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:border-slate-900 bg-white text-slate-800 text-xs font-semibold cursor-pointer"
          >
            {showTacticalGrid
              ? isHi
                ? 'सेक्टर ग्रिड छिपाएँ'
                : 'Hide Sector Grid'
              : isHi
                ? 'सेक्टर टेलीमेट्री ग्रिड देखें'
                : 'View Sector Telemetry Grid'}
          </button>
        </div>
      </div>

      {/* Precise Interactive Google Map of India (All 28 States & 8 UTs + Kolkata 12-Sector + 4,000+ Towns + Live GPS) */}
      <IndiaGoogleMapPanel
        patrolUnits={patrolUnits}
        safeZones={safeZones}
        activeAlerts={activeAlerts}
      />

      {/* Patrol Units & Safe Zones Roster */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-950">
              {isHi ? 'ड्यूटी पर शक्ति पैट्रोल दल' : 'Patrol Units On Duty'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {patrolUnits.length} {isHi ? 'सक्रिय' : 'Active'}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {patrolUnits.map((unit) => (
              <div key={unit.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {unit.callSign} · {unit.officerName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {unit.sector} · {unit.status}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums font-medium text-slate-700">
                  ETA {unit.etaMinutes}m
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-950">
              {isHi ? 'सत्यापित सुरक्षित स्थान (Pink Booths)' : 'Verified Safe Zones'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {safeZones.length} {isHi ? 'केंद्र' : 'Zones'}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {safeZones.map((sz) => (
              <div key={sz.id} className="py-3 flex items-center justify-between text-xs gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{sz.name}</p>
                  <p className="text-xs text-slate-500">
                    {sz.sector} · {sz.type}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                  {sz.lightingScore}% lit
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Optional Tactical Sector SVG Grid (Patrols, Safe Zones, Active SOS) */}
      {showTacticalGrid && (
        <section className="rounded-2xl bg-slate-950 border border-slate-800 p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                {isHi ? 'सेक्टर टेलीमेट्री ग्रिड' : 'Sector Patrol Telemetry Grid'}
              </h2>
              <p className="text-xs text-slate-400">
                {isHi
                  ? 'पैट्रोल व सेफ ज़ोन स्थिति हर 6 सेकंड में अपडेट होती है'
                  : 'Patrol and Pink Booth telemetry refreshes every 6s'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span>{isHi ? 'नीला: पिंक बूथ' : 'Blue: Pink Booth'}</span>
              <span>{isHi ? 'हरा: शक्ति पैट्रोल' : 'Emerald: Shakti Patrol'}</span>
              <span>{isHi ? 'लाल: सक्रिय SOS' : 'Rose: Active SOS'}</span>
            </div>
          </div>

          <div className="relative w-full aspect-[16/7] min-h-[260px] rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <defs>
                <pattern id="campusGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path
                    d="M 10 0 L 0 0 0 10"
                    fill="none"
                    stroke="rgba(148,163,184,0.12)"
                    strokeWidth="0.3"
                  />
                </pattern>
              </defs>
              <rect width="100" height="100" fill="url(#campusGrid)" />
              <path
                d="M 22 20 L 48 38 L 78 28 M 48 38 L 28 74 M 48 38 L 66 66 L 52 82"
                fill="none"
                stroke="rgba(56,189,248,0.28)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>

            {safeZones.map((sz) => (
              <div
                key={sz.id}
                style={{ left: `${sz.mapX}%`, top: `${sz.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group"
                title={`${sz.name} (${sz.lightingScore}% lit)`}
              >
                <span className="block w-3.5 h-3.5 rounded-sm bg-sky-400 border border-slate-950 shadow" />
              </div>
            ))}

            {patrolUnits.map((unit) => (
              <div
                key={unit.id}
                style={{ left: `${unit.mapX}%`, top: `${unit.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-700 pointer-events-none"
              >
                <div className="rounded-md bg-emerald-600/95 px-2 py-0.5 text-[10px] font-mono text-white border border-emerald-300 shadow">
                  {unit.callSign}
                </div>
              </div>
            ))}

            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                style={{ left: `${alert.mapX}%`, top: `${alert.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <span className="inline-flex rounded-full h-3.5 w-3.5 bg-rose-600 border-2 border-white" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Safe Walk / Campus Security Escort Scheduler */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'निवारक सुरक्षा सेवा' : 'Preventive Safeguard'}
            </p>
            <h2 className="text-xl font-bold text-slate-950">
              {isHi ? 'सेफ वॉक एस्कॉर्ट अनुरोध करें' : 'Request Safe Walk Escort'}
            </h2>
            <p className="text-sm text-slate-600">
              {isHi
                ? 'शाम या रात को लाइब्रेरी, मेट्रो/बस स्टॉप या गर्ल्स हॉस्टल के बीच पैदल जा रही हैं? सत्यापित महिला सुरक्षा अधिकारी या वॉलंटियर एस्कॉर्ट बुक करें।'
                : 'Walking between Kolkata transit hubs, campus buildings, or hostels after dark? Request a patrol officer or verified safety volunteer to accompany you.'}
            </p>
          </div>

          <form onSubmit={(e) => void submitEscort(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'आपका नाम' : 'Your Name'}
              </label>
              <input
                type="text"
                required
                value={escortName}
                onChange={(e) => setEscortName(e.target.value)}
                placeholder={isHi ? 'जैसे, सुचित्रा बनर्जी' : 'e.g., Suchitra Banerjee'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'मोबाइल नंबर (+91)' : 'Mobile Number (+91)'}
              </label>
              <input
                type="tel"
                required
                value={escortPhone}
                onChange={(e) => setEscortPhone(e.target.value)}
                placeholder="+91 98301 44210"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'पिकअप सेक्टर' : 'Pickup Sector'}
              </label>
              <select
                value={fromSector}
                onChange={(e) => setFromSector(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SECTOR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'गंतव्य सेक्टर' : 'Destination Sector'}
              </label>
              <select
                value={toSector}
                onChange={(e) => setToSector(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SECTOR_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'समय (IST)' : 'Pickup Time (IST)'}
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />{' '}
                {isHi ? 'एस्कॉर्ट बुक करें' : 'Request Escort'}
              </button>
            </div>
          </form>
          {escortMsg && <p className="text-xs font-medium text-emerald-700">{escortMsg}</p>}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-950">
              {isHi ? 'सक्रिय एस्कॉर्ट शेड्यूल' : 'Active Escort Schedule'}
            </h3>
            <span className="text-xs text-slate-500 inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> {escorts.length} {isHi ? 'टिकट' : 'Tickets'}
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {escorts.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                {isHi ? 'अभी कोई एस्कॉर्ट अनुरोध नहीं है।' : 'No escort requests scheduled yet.'}
              </p>
            ) : (
              escorts.slice(0, 5).map((esc) => (
                <div key={esc.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-950">
                      <span className="font-mono tabular-nums">{esc.ticketId}</span> ·{' '}
                      {esc.requesterName}
                    </p>
                    <p className="text-xs text-slate-600">
                      {esc.fromSector} → {esc.toSector} · {esc.scheduledTime} IST
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-slate-900">{esc.status}</p>
                    <p className="text-xs text-slate-500">
                      {esc.assignedUnit ? `${esc.assignedUnit}` : isHi ? 'प्रतीक्षारत' : 'Awaiting Unit'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
