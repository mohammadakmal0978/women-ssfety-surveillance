import { ExternalLink, Eye, MessageCircle, Moon, Navigation, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MEDIA_ASSETS, SECTOR_OPTIONS } from '../data/assets';
import {
  INDIAN_CITY_PRESETS,
  LanguageToggle,
  buildWhatsAppShareUrl,
  useLanguage,
} from '../i18n/LanguageContext';
import type { DashboardOverview, EscortRequest } from '../types';

interface SurveillanceViewProps {
  overview: DashboardOverview | null;
  onRefresh: () => void;
}

export function SurveillanceView({ overview, onRefresh }: SurveillanceViewProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [selectedSector, setSelectedSector] = useState<string>('All');
  const [cityId, setCityId] = useState<string>(INDIAN_CITY_PRESETS[0].id);
  const [nightVisionMap, setNightVisionMap] = useState<Record<string, boolean>>({});
  const [trackingOverlayMap, setTrackingOverlayMap] = useState<Record<string, boolean>>({
    'cam-1': true,
    'cam-2': true,
    'cam-3': true,
    'cam-4': true,
  });
  const [failedCams, setFailedCams] = useState<Record<string, boolean>>({});
  const [userGps, setUserGps] = useState<{ lat: number; lng: number; mapX: number; mapY: number } | null>(
    null,
  );

  const [escorts, setEscorts] = useState<Omit<EscortRequest, 'phone'>[]>([]);
  const [escortName, setEscortName] = useState('');
  const [escortPhone, setEscortPhone] = useState('');
  const [fromSector, setFromSector] = useState<string>(SECTOR_OPTIONS[1]);
  const [toSector, setToSector] = useState<string>(SECTOR_OPTIONS[2]);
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

  function locateUserOnMap() {
    const preset = INDIAN_CITY_PRESETS.find((c) => c.id === cityId) ?? INDIAN_CITY_PRESETS[0];
    if (!navigator.geolocation) {
      setUserGps({ lat: preset.lat, lng: preset.lng, mapX: 46, mapY: 44 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserGps({
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          mapX: 46,
          mapY: 44,
        });
      },
      () => {
        setUserGps({ lat: preset.lat, lng: preset.lng, mapX: 46, mapY: 44 });
      },
      { enableHighAccuracy: true, timeout: 5000 },
    );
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

  const cameras = overview?.cameras ?? [];
  const filteredCameras =
    selectedSector === 'All' ? cameras : cameras.filter((c) => c.sector === selectedSector);
  const patrolUnits = overview?.patrolUnits ?? [];
  const safeZones = overview?.safeZones ?? [];
  const activeAlerts = overview?.activeAlerts ?? [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {isHi ? 'लाइव GPS ट्रैकिंग व स्मार्ट CCTV निगरानी' : 'Live GPS Tracking & Smart CCTV Monitoring'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {isHi ? 'कैंपस निगरानी व पैट्रोल टेलीमेट्री' : 'Campus Surveillance & Patrol Telemetry'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isHi
              ? 'सक्रिय गेट व हॉस्टल कैमरे, शक्ति गश्ती इकाइयाँ, पिंक पुलिस बूथ देखें और शाम के समय सुरक्षित वॉक एस्कॉर्ट बुक करें।'
              : 'Inspect active perimeter camera streams, real-time Shakti patrol positions, Pink Police Booths, and schedule verified walking escorts.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <LanguageToggle />
          <select
            aria-label={isHi ? 'शहर GPS प्रीसेट चुनें' : 'Select Indian city preset'}
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            {INDIAN_CITY_PRESETS.map((c) => (
              <option key={c.id} value={c.id}>
                {isHi ? c.labelHi : c.labelEn}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={locateUserOnMap}
            className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            {isHi ? 'मेरा GPS पिन करें' : 'Pin My GPS Location'}
          </button>
        </div>
      </div>

      {userGps && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-slate-900 font-medium font-mono tabular-nums">
            {isHi ? 'पिन की गई GPS लोकेशन:' : 'Pinned GPS Coordinates:'} {userGps.lat}, {userGps.lng}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={buildWhatsAppShareUrl({
                lat: userGps.lat,
                lng: userGps.lng,
                sector: selectedSector === 'All' ? 'Campus Zone' : selectedSector,
                lang,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {isHi ? 'WhatsApp पर शेयर करें' : 'Share on WhatsApp'}
            </a>
            <a
              href={`https://maps.google.com/?q=${userGps.lat},${userGps.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Google Maps
            </a>
          </div>
        </div>
      )}

      {/* Interactive Tactical GPS Sector Map */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 rounded-2xl bg-slate-950 border border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                {isHi ? 'लाइव GPS कैंपस सेक्टर ग्रिड' : 'Live GPS Campus Sector Grid'}
              </h2>
              <p className="text-xs text-slate-400">
                {isHi
                  ? 'कैमरे फ़िल्टर करने के लिए सेक्टर मार्कर पर क्लिक करें · हर 6 सेकंड में अपडेट'
                  : 'Click any sector marker to filter cameras · Patrol positions refresh every 6s'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span>{isHi ? 'नीला: पिंक बूथ / सेफ ज़ोन' : 'Blue: Pink Booth / Safe Zone'}</span>
              <span>{isHi ? 'हरा: शक्ति पैट्रोल' : 'Emerald: Shakti Patrol'}</span>
              <span>{isHi ? 'लाल: सक्रिय SOS' : 'Rose: Active SOS'}</span>
            </div>
          </div>

          <div className="relative w-full aspect-[16/9] min-h-[300px] rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            {/* Subtle SVG campus pathways & grid */}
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
              <rect x="40" y="30" width="16" height="12" rx="1.5" fill="rgba(30,41,59,0.9)" stroke="rgba(148,163,184,0.25)" strokeWidth="0.4" />
              <rect x="70" y="20" width="15" height="16" rx="1.5" fill="rgba(30,41,59,0.9)" stroke="rgba(148,163,184,0.25)" strokeWidth="0.4" />
              <rect x="14" y="14" width="14" height="12" rx="1.5" fill="rgba(30,41,59,0.9)" stroke="rgba(148,163,184,0.25)" strokeWidth="0.4" />
              <rect x="20" y="66" width="18" height="14" rx="1.5" fill="rgba(30,41,59,0.9)" stroke="rgba(148,163,184,0.25)" strokeWidth="0.4" />
            </svg>

            {/* Safe Zones */}
            {safeZones.map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => setSelectedSector(sz.sector)}
                style={{ left: `${sz.mapX}%`, top: `${sz.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus:outline-none"
                title={`${sz.name} (${sz.lightingScore}% lit)`}
              >
                <span className="block w-3.5 h-3.5 rounded-sm bg-sky-400 border border-slate-950 shadow" />
                <span className="mt-1 hidden group-hover:block whitespace-nowrap rounded bg-slate-950/95 px-2 py-0.5 text-[11px] text-sky-200 border border-slate-700">
                  {sz.name}
                </span>
              </button>
            ))}

            {/* Camera Nodes */}
            {cameras.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setSelectedSector(cam.sector)}
                style={{ left: `${cam.mapX}%`, top: `${cam.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                title={`${cam.code}: ${cam.name}`}
              >
                <span
                  className={`block px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border ${
                    cam.status === 'Alerting'
                      ? 'bg-rose-600 text-white border-rose-300'
                      : 'bg-slate-800/95 text-slate-200 border-slate-600 hover:border-white'
                  }`}
                >
                  {cam.code}
                </span>
              </button>
            ))}

            {/* Moving Patrol Units */}
            {patrolUnits.map((unit) => (
              <div
                key={unit.id}
                style={{ left: `${unit.mapX}%`, top: `${unit.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-700 pointer-events-none"
              >
                <div className="flex items-center gap-1 rounded-md bg-emerald-600/95 px-2 py-0.5 text-[10px] font-mono text-white border border-emerald-300 shadow">
                  <span>{unit.callSign}</span>
                </div>
              </div>
            ))}

            {/* Active SOS Beacons */}
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                style={{ left: `${alert.mapX}%`, top: `${alert.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-600 border-2 border-white" />
                </span>
              </div>
            ))}

            {/* User GPS Pin */}
            {userGps && (
              <div
                style={{ left: `${userGps.mapX}%`, top: `${userGps.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div className="rounded-md bg-amber-500 text-slate-950 px-2 py-0.5 text-[10px] font-semibold shadow border border-white">
                  {isHi ? 'आप' : 'You'} ({userGps.lat}, {userGps.lng})
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Patrol Units & Safe Zones Roster */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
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

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-sm font-semibold text-slate-950">
              {isHi ? 'सत्यापित सुरक्षित स्थान (Pink Booths)' : 'Verified Safe Zones'}
            </h3>
            <div className="space-y-2">
              {safeZones.map((sz) => (
                <div key={sz.id} className="flex items-center justify-between text-xs">
                  <span className="text-slate-700">
                    {sz.name} · <span className="text-slate-500">{sz.type}</span>
                  </span>
                  <span className="font-mono tabular-nums text-emerald-700 font-medium">
                    {sz.lightingScore}% lit
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live Camera Feed Matrix */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-950">
              {isHi ? 'स्मार्ट निगरानी कैमरा फ़ीड्स' : 'Smart Surveillance Camera Feeds'}
            </h2>
            <p className="text-xs text-slate-600">
              {isHi
                ? 'प्रत्येक कैमरा नोड पर नाइट-विज़न या ट्रैकिंग बॉक्स चालू/बंद करें।'
                : 'Toggle night-vision enhancement or subject bounding overlays per camera node.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            {['All', ...cameras.map((c) => c.sector)].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSelectedSector(sec)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selectedSector === sec
                    ? 'bg-white text-slate-950 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {sec === 'All' && isHi ? 'सभी' : sec}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredCameras.map((cam) => {
            const imgSrc = MEDIA_ASSETS.cameras[cam.id];
            const nightMode = nightVisionMap[cam.id] ?? cam.nightVision;
            const showBoxes = trackingOverlayMap[cam.id] ?? true;

            return (
              <article
                key={cam.id}
                className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden text-white"
              >
                <div className="relative aspect-[16/9] bg-slate-900 overflow-hidden">
                  {imgSrc && !failedCams[cam.id] ? (
                    <img
                      src={imgSrc}
                      alt={`${cam.name} surveillance feed`}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedCams((prev) => ({ ...prev, [cam.id]: true }))}
                      className={`w-full h-full object-cover transition-all duration-200 ${
                        nightMode ? 'grayscale contrast-125 brightness-110 sepia-[.25] hue-rotate-60' : ''
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                      {cam.code} Stream Buffer
                    </div>
                  )}

                  {showBoxes && cam.aiTracking && (
                    <svg
                      viewBox="0 0 100 56"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      <rect
                        x="36"
                        y="26"
                        width="11"
                        height="19"
                        fill="none"
                        stroke={cam.status === 'Alerting' ? '#f43f5e' : '#34d399'}
                        strokeWidth="0.45"
                        strokeDasharray="1.5 1"
                      />
                      <text
                        x="36"
                        y="24.5"
                        fill={cam.status === 'Alerting' ? '#fda4af' : '#6ee7b7'}
                        fontSize="2.4"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        PEDESTRIAN · SAFE
                      </text>
                    </svg>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/50 pointer-events-none" />

                  <div className="absolute top-3 inset-x-3 flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="bg-slate-950/85 px-2.5 py-1 rounded-md border border-slate-700 text-slate-100">
                      {cam.code} · {cam.sector}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-md border ${
                        cam.status === 'Alerting'
                          ? 'bg-rose-600/90 border-rose-300 text-white'
                          : 'bg-slate-950/85 border-slate-700 text-emerald-300'
                      }`}
                    >
                      {cam.status}
                    </span>
                  </div>

                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-between text-xs text-slate-300 font-mono tabular-nums">
                    <span>{isHi ? 'प्रकाश' : 'Lighting'}: {cam.lightingLux} lx</span>
                    <span>{isHi ? 'भीड़' : 'Crowd'}: {cam.crowdLevel}</span>
                  </div>
                </div>

                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{cam.name}</h3>
                    <p className="text-xs text-slate-400">
                      {cam.sirenActive
                        ? isHi
                          ? 'रिमोट सायरन सक्रिय'
                          : 'Remote Deterrent Siren Active'
                        : isHi
                          ? 'सामान्य परिधि निगरानी'
                          : 'Nominal Perimeter Watch'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setNightVisionMap((prev) => ({ ...prev, [cam.id]: !nightMode }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        nightMode
                          ? 'bg-emerald-950 border-emerald-700 text-emerald-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      {isHi ? 'नाइट फ़िल्टर' : 'Night Filter'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTrackingOverlayMap((prev) => ({ ...prev, [cam.id]: !showBoxes }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        showBoxes
                          ? 'bg-slate-800 border-slate-600 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {isHi ? 'ट्रैकिंग बॉक्स' : 'Tracking Box'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Safe Walk / Campus Security Escort Scheduler */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'निवारक सुरक्षा सेवा' : 'Preventive Safeguard'}
            </p>
            <h2 className="text-xl font-bold text-slate-950">
              {isHi ? 'सेफ वॉक कैंपस एस्कॉर्ट अनुरोध करें' : 'Request Safe Walk Campus Escort'}
            </h2>
            <p className="text-sm text-slate-600">
              {isHi
                ? 'शाम या रात को लाइब्रेरी, मेट्रो/बस स्टॉप या गर्ल्स हॉस्टल के बीच पैदल जा रही हैं? सत्यापित महिला सुरक्षा अधिकारी या वॉलंटियर एस्कॉर्ट बुक करें।'
                : 'Walking between academic buildings, transit stops, or hostels after dark? Request a patrol officer or verified safety volunteer to accompany you.'}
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
                placeholder={isHi ? 'जैसे, स्नेहा कुलकर्णी' : 'e.g., Sneha Kulkarni'}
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
                placeholder="+91 98112 30491"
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
