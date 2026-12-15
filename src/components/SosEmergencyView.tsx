import {
  BellOff,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Plus,
  ShieldAlert,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { SECTOR_OPTIONS } from '../data/assets';
import {
  INDIAN_CITY_PRESETS,
  LanguageToggle,
  buildWhatsAppShareUrl,
  formatIstDateTime,
  useLanguage,
} from '../i18n/LanguageContext';
import type { AlertMode, PublicSosSummary, TrustedContact } from '../types';
import { safetyAudio } from '../utils/safetyAudio';

interface ActiveSosTicket {
  alert: PublicSosSummary;
  receiptToken: string;
  nearestUnit: string;
  notifiedGuardians: string[];
}

interface SosEmergencyViewProps {
  activeTicket: ActiveSosTicket | null;
  onAlertTriggered: (ticket: ActiveSosTicket) => void;
  onAlertCancelled: () => void;
}

const CALLER_PRESETS = [
  { id: 'maa', en: 'Maa · Family Line', hi: 'माँ · कॉल आ रही है' },
  { id: 'papa', en: 'Papa · Family Line', hi: 'पापा · कॉल आ रही है' },
  { id: 'warden', en: 'Hostel Warden Desk', hi: 'हॉस्टल वार्डन डेस्क' },
  { id: 'didi', en: 'Didi · Home', hi: 'दीदी · घर से कॉल' },
];

export function SosEmergencyView({
  activeTicket,
  onAlertTriggered,
  onAlertCancelled,
}: SosEmergencyViewProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [mode, setMode] = useState<AlertMode>('loud');
  const [sector, setSector] = useState<string>(SECTOR_OPTIONS[1]);
  const [cityId, setCityId] = useState<string>(INDIAN_CITY_PRESETS[0].id);
  const [reporterName, setReporterName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number; source: string }>({
    lat: 28.6145,
    lng: 77.2104,
    source: 'New Delhi Sector Preset (IST)',
  });
  const [countdown, setCountdown] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [sirenPlaying, setSirenPlaying] = useState(false);
  const [callerId, setCallerId] = useState<string>('maa');
  const [fakeCallState, setFakeCallState] = useState<'idle' | 'scheduled' | 'ringing' | 'connected'>(
    'idle',
  );
  const [fakeCallSeconds, setFakeCallSeconds] = useState(0);

  const [guardians, setGuardians] = useState<TrustedContact[]>([]);
  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianRelation, setNewGuardianRelation] = useState('');
  const [newGuardianPhone, setNewGuardianPhone] = useState('');
  const [newGuardianEmail, setNewGuardianEmail] = useState('');
  const [guardianStatus, setGuardianStatus] = useState('');

  const activeCaller = CALLER_PRESETS.find((c) => c.id === callerId) ?? CALLER_PRESETS[0];

  useEffect(() => {
    void fetchGuardians();
    return () => {
      safetyAudio.stopSiren();
      safetyAudio.stopRingtone();
    };
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      void submitSosAlert();
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  useEffect(() => {
    if (fakeCallState !== 'connected') {
      setFakeCallSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setFakeCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [fakeCallState]);

  async function fetchGuardians() {
    try {
      const res = await fetch('/api/trusted-contacts');
      if (!res.ok) return;
      const data = (await res.json()) as { contacts: TrustedContact[] };
      setGuardians(data.contacts);
    } catch {
      // Handled gracefully
    }
  }

  function handleCityPresetChange(nextId: string) {
    setCityId(nextId);
    const preset = INDIAN_CITY_PRESETS.find((c) => c.id === nextId);
    if (preset) {
      setCoords({
        lat: preset.lat,
        lng: preset.lng,
        source: `${isHi ? preset.labelHi : preset.labelEn} (IST)`,
      });
    }
  }

  function detectBrowserGps() {
    if (!navigator.geolocation) {
      setError(
        isHi
          ? 'ब्राउज़र GPS उपलब्ध नहीं है; चयनित भारतीय शहर/सेक्टर निर्देशांक उपयोग किए जा रहे हैं।'
          : 'Browser geolocation is unavailable; using selected Indian city/sector coordinates.',
      );
      return;
    }
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          source: isHi ? 'लाइव डिवाइस GPS' : 'Live Device GPS',
        });
      },
      () => {
        setError(
          isHi
            ? 'लोकेशन अनुमति अस्वीकार की गई; चयनित शहर GPS उपयोग किया जा रहा है।'
            : 'Location permission denied; falling back to selected city sector GPS.',
        );
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  }

  async function submitSosAlert() {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          sector,
          reporterName: reporterName || 'Campus User',
          phone: phone || 'Not provided',
          note,
          lat: coords.lat,
          lng: coords.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to dispatch SOS alert.');
        return;
      }
      if (mode === 'loud') {
        const started = safetyAudio.startSiren();
        setSirenPlaying(started);
      }
      onAlertTriggered(data as ActiveSosTicket);
    } catch {
      setError(
        isHi
          ? 'आपातकालीन नियंत्रण कक्ष से संपर्क करने में नेटवर्क त्रुटि।'
          : 'Network error while contacting emergency dispatch.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelSos() {
    if (!activeTicket) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/alerts/${activeTicket.alert.id}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiptToken: activeTicket.receiptToken }),
      });
      if (res.ok) {
        safetyAudio.stopSiren();
        setSirenPlaying(false);
        onAlertCancelled();
      } else {
        const data = await res.json();
        setError(data.error || 'Could not cancel alert.');
      }
    } catch {
      setError('Unable to reach server to cancel alert.');
    } finally {
      setSubmitting(false);
    }
  }

  function toggleSiren() {
    if (sirenPlaying) {
      safetyAudio.stopSiren();
      setSirenPlaying(false);
    } else {
      const started = safetyAudio.startSiren();
      setSirenPlaying(started);
    }
  }

  function triggerFakeCall(delayMs: number) {
    setFakeCallState('scheduled');
    window.setTimeout(() => {
      setFakeCallState('ringing');
      safetyAudio.startRingtone();
    }, delayMs);
  }

  function answerFakeCall() {
    safetyAudio.stopRingtone();
    setFakeCallState('connected');
  }

  function endFakeCall() {
    safetyAudio.stopRingtone();
    setFakeCallState('idle');
  }

  async function handleAddGuardian(e: React.FormEvent) {
    e.preventDefault();
    setGuardianStatus('');
    try {
      const res = await fetch('/api/trusted-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newGuardianName,
          relationship: newGuardianRelation,
          phone: newGuardianPhone,
          email: newGuardianEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGuardianStatus(data.error || 'Failed to add guardian.');
        return;
      }
      setGuardians((prev) => [...prev, data.contact]);
      setNewGuardianName('');
      setNewGuardianRelation('');
      setNewGuardianPhone('');
      setNewGuardianEmail('');
      setGuardianStatus(
        isHi
          ? 'अभिभावक को आपातकालीन सूचना सूची में सहेजा गया।'
          : 'Guardian saved to emergency notification list.',
      );
    } catch {
      setGuardianStatus('Network error while saving guardian.');
    }
  }

  async function handleRemoveGuardian(id: string) {
    try {
      const res = await fetch(`/api/trusted-contacts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setGuardians((prev) => prev.filter((g) => g.id !== id));
      }
    } catch {
      // Ignore
    }
  }

  const activeLat = activeTicket ? activeTicket.alert.lat : coords.lat;
  const activeLng = activeTicket ? activeTicket.alert.lng : coords.lng;
  const activeSector = activeTicket ? activeTicket.alert.sector : sector;
  const whatsappUrl = buildWhatsAppShareUrl({
    lat: activeLat,
    lng: activeLng,
    sector: activeSector,
    alertCode: activeTicket?.alert.code,
    lang,
  });
  const mapsUrl = `https://maps.google.com/?q=${activeLat},${activeLng}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-rose-700">
            {isHi ? 'आपातकालीन पैनिक प्रतिक्रिया · भारत' : 'Emergency Panic Response · India'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {isHi ? 'SOS पैनिक अलर्ट व सुरक्षा उपकरण' : 'SOS Panic Alert & Personal Deterrent Tools'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isHi
              ? 'कैंपस सुरक्षा कक्ष को लाइव GPS भेजें, WhatsApp पर परिवार को लोकेशन साझा करें, या 112 / 1091 पर तुरंत कॉल करें।'
              : 'Broadcast live GPS coordinates to Campus Security Dispatch, share your Google Maps pin on WhatsApp, or dial national helplines 112 and 1091 immediately.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <LanguageToggle />
          <button
            type="button"
            onClick={detectBrowserGps}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:border-slate-900 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-rose-600" />
            {isHi ? 'डिवाइस GPS अपडेट करें' : 'Refresh Device GPS'}
          </button>
        </div>
      </div>

      {/* One-Tap Indian National Helplines Bar */}
      <section
        aria-label="Indian Emergency Quick-Dial Helplines"
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-slate-950">
            {isHi ? 'एक-टैप भारतीय राष्ट्रीय हेल्पलाइन (टोल-फ्री)' : 'One-Tap Indian National Helplines (Toll-Free)'}
          </p>
          <p className="text-xs text-slate-500">
            {isHi
              ? 'तुरंत पुलिस, महिला सहायता या साइबर सुरक्षा से जुड़ें'
              : 'Connect directly with police, women safety, or cyber response lines'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="tel:112"
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">112</span> · {isHi ? 'पुलिस / आपात' : 'ERSS Police'}
          </a>
          <a
            href="tel:1091"
            className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">1091</span> · {isHi ? 'महिला हेल्पलाइन' : 'Women'}
          </a>
          <a
            href="tel:181"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">181</span> · NCW
          </a>
          <a
            href="tel:1930"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">1930</span> · {isHi ? 'साइबर' : 'Cyber'}
          </a>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Primary SOS Panic Console */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                {isHi ? 'SOS डिस्पैच मोड' : 'Dispatch Mode'}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                {coords.source}: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setMode('loud')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  mode === 'loud' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> {isHi ? 'लाउड SOS' : 'Loud SOS'}
              </button>
              <button
                type="button"
                onClick={() => setMode('silent')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  mode === 'silent' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                }`}
              >
                <BellOff className="w-3.5 h-3.5" /> {isHi ? 'साइलेंट SOS' : 'Silent SOS'}
              </button>
            </div>
          </div>

          {!activeTicket ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'शहर / कैंपस GPS प्रीसेट' : 'Indian City GPS Preset'}
                  </label>
                  <select
                    value={cityId}
                    onChange={(e) => handleCityPresetChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {INDIAN_CITY_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isHi ? c.labelHi : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'निकटतम सेक्टर / गेट' : 'Campus / Transit Sector'}
                  </label>
                  <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {SECTOR_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'आपका नाम (वैकल्पिक)' : 'Your Name (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder={isHi ? 'जैसे, अनन्या शर्मा' : 'e.g., Ananya Sharma'}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'मोबाइल नंबर (+91, वैकल्पिक)' : 'Callback Mobile (+91, Optional)'}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98201 44210"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'स्थिति विवरण / लैंडमार्क' : 'Quick Context / Landmark Note'}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      isHi
                        ? 'जैसे, मेट्रो गेट 2 के पास कोई पीछा कर रहा है'
                        : 'e.g., Being followed near Metro Gate 2 / East Stairs'
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              {countdown !== null ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-4">
                  <p className="text-sm font-semibold text-rose-900">
                    {isHi ? 'SOS अलर्ट भेजा जा रहा है:' : `Broadcasting ${mode === 'silent' ? 'Silent' : 'Loud'} SOS in`}{' '}
                    <span className="font-mono text-xl tabular-nums">{countdown}s</span>
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCountdown(null);
                        void submitSosAlert();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
                    >
                      {isHi ? 'अभी भेजें' : 'Send Immediately'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCountdown(null)}
                      className="px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-medium cursor-pointer"
                    >
                      {isHi ? 'रद्द करें' : 'Cancel Trigger'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setCountdown(3)}
                      className="flex-1 py-4 px-6 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-base transition-colors inline-flex items-center justify-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    >
                      <ShieldAlert className="w-5 h-5" />
                      {submitting
                        ? isHi
                          ? 'अलर्ट भेजा जा रहा है...'
                          : 'Dispatching Alert...'
                        : isHi
                          ? `${mode === 'silent' ? 'साइलेंट' : 'लाउड'} SOS अलर्ट भेजें`
                          : `Trigger ${mode === 'silent' ? 'Silent' : 'Loud'} SOS Panic Alert`}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitSosAlert()}
                      className="py-4 px-5 rounded-2xl border border-rose-300 hover:bg-rose-50 text-rose-700 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isHi ? 'तुरंत डिस्पैच' : 'Instant Dispatch'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {isHi ? 'WhatsApp पर लाइव लोकेशन भेजें' : 'Share Live Location on WhatsApp'}
                    </a>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {isHi ? 'Google Maps पर देखें' : 'Preview on Google Maps'}
                    </a>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-rose-300 bg-rose-50/70 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-rose-700">
                    {isHi ? 'SOS प्रसारण सक्रिय' : 'SOS Broadcast Active'} ·{' '}
                    {activeTicket.alert.mode === 'silent'
                      ? isHi
                        ? 'साइलेंट मोड'
                        : 'Silent Mode'
                      : isHi
                        ? 'लाउड सायरन मोड'
                        : 'Loud Siren Mode'}
                  </p>
                  <h3 className="text-2xl font-bold text-slate-950 font-mono tabular-nums mt-1">
                    {activeTicket.alert.code}
                  </h3>
                  <p className="text-sm text-slate-700 mt-1">
                    {isHi ? 'सेक्टर:' : 'Sector:'}{' '}
                    <span className="font-semibold">{activeTicket.alert.sector}</span> ·{' '}
                    {isHi ? 'पैट्रोल यूनिट:' : 'Patrol Assigned:'}{' '}
                    <span className="font-semibold">{activeTicket.nearestUnit}</span>
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                    {formatIstDateTime(activeTicket.alert.createdAt)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCancelSos()}
                  className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isHi ? 'मैं सुरक्षित हूँ / SOS रद्द करें' : 'Mark Safe / Cancel SOS'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  {isHi ? 'WhatsApp पर परिवार को SOS पिन भेजें' : 'Send SOS Pin via WhatsApp'}
                </a>
                <a
                  href="tel:112"
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {isHi ? '112 पर कॉल करें' : 'Call 112 Now'}
                </a>
              </div>

              <div className="border-t border-rose-200 pt-4 space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  {isHi ? 'सूचित किए गए अभिभावक व पुलिस इकाइयाँ:' : 'Guardians & Units Notified:'}
                </p>
                <ul className="text-xs text-slate-700 space-y-1">
                  <li>
                    {isHi
                      ? `कैंपस नियंत्रण कक्ष · यूनिट ${activeTicket.nearestUnit} रवाना (लगभग 2 मिनट)`
                      : `Campus Dispatch Center · Unit ${activeTicket.nearestUnit} en route (ETA ~2 min)`}
                  </li>
                  {activeTicket.notifiedGuardians.map((g) => (
                    <li key={g}>
                      {isHi ? `SMS व लाइव GPS लिंक भेजा गया: ${g}` : `SMS & Live GPS link queued to ${g}`}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Right: Deterrent Siren & Fake Call Simulator */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  {isHi ? 'तेज़ सायरन अलार्म' : 'Acoustic Deterrent Siren'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {isHi
                    ? 'आसपास के लोगों का ध्यान खींचने के लिए फ़ोन स्पीकर से तेज़ डुअल-टोन अलार्म बजाएँ।'
                    : 'Emits a continuous dual-tone alarm through your device speaker to draw immediate bystander attention.'}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleSiren}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  sirenPlaying
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-slate-950 text-white hover:bg-slate-800'
                }`}
              >
                {sirenPlaying ? (
                  <>
                    <VolumeX className="w-4 h-4" /> {isHi ? 'सायरन रोकें' : 'Stop Siren'}
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" /> {isHi ? 'अलार्म बजाएँ' : 'Sound Alarm'}
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                {isHi ? 'नकली इनकमिंग कॉल (Fake Call)' : 'Fake Incoming Call Escort'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {isHi
                  ? 'असुरक्षित स्थिति से बाहर निकलने के लिए माँ, पापा या वार्डन की नकली कॉल स्क्रीन चालू करें।'
                  : 'Schedule a realistic ringing phone screen so you have an immediate pretext to step into a crowded area or Pink Booth.'}
              </p>
            </div>

            {fakeCallState === 'idle' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {CALLER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setCallerId(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                        callerId === preset.id
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {isHi ? preset.hi.split(' · ')[0] : preset.en.split(' · ')[0]}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => triggerFakeCall(4000)}
                    className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <PhoneIncoming className="w-4 h-4" />{' '}
                    {isHi ? '4 सेकंड में रिंग करें' : 'Ring in 4 Seconds'}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerFakeCall(50)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    {isHi ? 'अभी रिंग करें' : 'Ring Now'}
                  </button>
                </div>
              </div>
            )}

            {fakeCallState === 'scheduled' && (
              <p className="text-xs font-medium text-amber-700">
                {isHi
                  ? 'कॉल शेड्यूल हो गई है — 4 सेकंड में घंटी बजेगी...'
                  : 'Incoming call scheduled — ringing in 4 seconds...'}
              </p>
            )}

            {fakeCallState === 'ringing' && (
              <div className="rounded-2xl bg-slate-950 text-white p-5 space-y-4">
                <div>
                  <p className="text-xs text-slate-400">
                    {isHi ? 'इनकमिंग मोबाइल कॉल' : 'Incoming Mobile Call'}
                  </p>
                  <p className="text-lg font-semibold mt-0.5">
                    {isHi ? activeCaller.hi : activeCaller.en}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={answerFakeCall}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PhoneCall className="w-4 h-4" /> {isHi ? 'उठाएँ' : 'Answer'}
                  </button>
                  <button
                    type="button"
                    onClick={endFakeCall}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" /> {isHi ? 'काटें' : 'Decline'}
                  </button>
                </div>
              </div>
            )}

            {fakeCallState === 'connected' && (
              <div className="rounded-2xl bg-slate-950 text-white p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-emerald-400">
                    {isHi ? 'कॉल जुड़ी हुई है' : 'Call Connected'}
                  </p>
                  <p className="text-base font-semibold">
                    {isHi ? activeCaller.hi : activeCaller.en}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-300 mt-0.5">
                    00:{String(fakeCallSeconds).padStart(2, '0')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={endFakeCall}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {isHi ? 'कॉल समाप्त करें' : 'End Call'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trusted Emergency Guardians */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              {isHi ? 'विश्वसनीय आपातकालीन संपर्क (Guardians)' : 'Trusted Emergency Contacts'}
            </h2>
            <p className="text-xs text-slate-600">
              {isHi
                ? 'सर्वर पर सुरक्षित रहते हैं और जब भी आप SOS अलर्ट भेजती हैं, इन्हें तुरंत सूचित किया जाता है।'
                : 'Saved on the server and automatically queued whenever you trigger an SOS panic alert.'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {guardians.length} {isHi ? 'संपर्क सक्रिय' : 'Contacts Active'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {guardians.map((g) => (
            <div
              key={g.id}
              className="border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-slate-950 truncate">{g.name}</p>
                <p className="text-xs text-slate-500">{g.relationship}</p>
                <p className="text-xs font-mono tabular-nums text-slate-700">{g.phone}</p>
                {g.email && <p className="text-xs text-slate-500 truncate">{g.email}</p>}
              </div>
              <button
                type="button"
                aria-label={`Remove ${g.name}`}
                onClick={() => void handleRemoveGuardian(g.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => void handleAddGuardian(e)}
          className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {isHi ? 'पूरा नाम' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              value={newGuardianName}
              onChange={(e) => setNewGuardianName(e.target.value)}
              placeholder={isHi ? 'अभिभावक का नाम' : 'Guardian name'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {isHi ? 'संबंध' : 'Relationship'}
            </label>
            <input
              type="text"
              value={newGuardianRelation}
              onChange={(e) => setNewGuardianRelation(e.target.value)}
              placeholder={isHi ? 'माँ / हॉस्टल वार्डन' : 'Maa / Hostel Warden'}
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
              value={newGuardianPhone}
              onChange={(e) => setNewGuardianPhone(e.target.value)}
              placeholder="+91 98201 44210"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {isHi ? 'ईमेल (वैकल्पिक)' : 'Email (Optional)'}
            </label>
            <input
              type="email"
              value={newGuardianEmail}
              onChange={(e) => setNewGuardianEmail(e.target.value)}
              placeholder="guardian@example.in"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {isHi ? 'संपर्क जोड़ें' : 'Add Contact'}
          </button>
        </form>
        {guardianStatus && <p className="text-xs text-slate-600">{guardianStatus}</p>}
      </section>
    </div>
  );
}
