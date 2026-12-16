import {
  BellOff,
  CheckCircle2,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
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
import { useEffect, useRef, useState } from 'react';
import { SECTOR_OPTIONS } from '../data/assets';
import { INDIA_STATES_AND_UTS, KOLKATA_PRECISION_ZONES } from '../data/indiaGeography';
import {
  LanguageToggle,
  buildSmsShareUrl,
  buildWhatsAppShareUrl,
  formatIstDateTime,
  useLanguage,
} from '../i18n/LanguageContext';
import type { AlertMode, PublicSosSummary, TrustedContact } from '../types';
import { safetyAudio } from '../utils/safetyAudio';
import { IndiaGoogleMapPanel } from './IndiaGoogleMapPanel';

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
  const [sector, setSector] = useState<string>(SECTOR_OPTIONS[0]);
  const [stateCode, setStateCode] = useState<string>('WB');
  const [selectedCityName, setSelectedCityName] = useState<string>('Kolkata');
  const [kolkataZoneId, setKolkataZoneId] = useState<string>(KOLKATA_PRECISION_ZONES[0].id);
  const [showIndiaMapPicker, setShowIndiaMapPicker] = useState<boolean>(false);

  const [reporterName, setReporterName] = useState('');
  const [phone, setPhone] = useState('');
  const [targetAlertPhone, setTargetAlertPhone] = useState('');
  const [note, setNote] = useState('');
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    source: string;
    accuracyMeters?: number | null;
  }>({
    lat: KOLKATA_PRECISION_ZONES[0].lat,
    lng: KOLKATA_PRECISION_ZONES[0].lng,
    source: `${KOLKATA_PRECISION_ZONES[0].name}, Kolkata (IST)`,
    accuracyMeters: null,
  });

  const [countdown, setCountdown] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [smsRingStatus, setSmsRingStatus] = useState('');

  const [sirenPlaying, setSirenPlaying] = useState(false);
  const [ringingAlert, setRingingAlert] = useState(false);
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

  const smsLauncherRef = useRef<HTMLAnchorElement | null>(null);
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
      if (!targetAlertPhone && data.contacts.length > 0) {
        const preferred = data.contacts.find((c) => c.phone.startsWith('+')) ?? data.contacts[0];
        setTargetAlertPhone(preferred.phone);
      }
    } catch {
      // Handled gracefully
    }
  }

  const activeStateObj =
    INDIA_STATES_AND_UTS.find((s) => s.code === stateCode) ?? INDIA_STATES_AND_UTS[0];

  function handleStateChange(nextCode: string) {
    setStateCode(nextCode);
    const region = INDIA_STATES_AND_UTS.find((s) => s.code === nextCode);
    if (region) {
      const firstCity = region.cities[0];
      setSelectedCityName(firstCity ? firstCity.name : region.capital);
      setCoords({
        lat: firstCity ? firstCity.lat : region.lat,
        lng: firstCity ? firstCity.lng : region.lng,
        source: `${isHi ? region.nameHi : region.nameEn} · ${
          firstCity ? (isHi ? firstCity.nameHi : firstCity.name) : region.capital
        }`,
        accuracyMeters: null,
      });
    }
  }

  function handleCityChange(cityName: string) {
    setSelectedCityName(cityName);
    const city = activeStateObj.cities.find((c) => c.name === cityName);
    if (city) {
      setCoords({
        lat: city.lat,
        lng: city.lng,
        source: `${isHi ? activeStateObj.nameHi : activeStateObj.nameEn} · ${
          isHi ? city.nameHi : city.name
        }`,
        accuracyMeters: null,
      });
    }
  }

  function handleKolkataZoneChange(zoneId: string) {
    setKolkataZoneId(zoneId);
    const zone = KOLKATA_PRECISION_ZONES.find((z) => z.id === zoneId);
    if (zone) {
      setStateCode('WB');
      setSelectedCityName('Kolkata');
      setCoords({
        lat: zone.lat,
        lng: zone.lng,
        source: `${isHi ? zone.nameHi : zone.name}, Kolkata`,
        accuracyMeters: null,
      });
    }
  }

  function detectBrowserGps() {
    if (!navigator.geolocation) {
      setError(
        isHi
          ? 'ब्राउज़र GPS उपलब्ध नहीं है; चयनित भारतीय राज्य/शहर निर्देशांक उपयोग किए जा रहे हैं।'
          : 'Browser geolocation is unavailable; using selected Indian state/city coordinates.',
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
          accuracyMeters: Math.round(pos.coords.accuracy),
        });
      },
      () => {
        setError(
          isHi
            ? 'लोकेशन अनुमति अस्वीकार की गई; चयनित राज्य/शहर GPS उपयोग किया जा रहा है।'
            : 'Location permission denied; falling back to selected Indian city GPS.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  }

  function triggerDeviceSmsAndRing(targetNumber: string, ticketCode?: string) {
    // 1. Always ring audio alert on the user's device immediately
    safetyAudio.startRingtone();
    setRingingAlert(true);
    if (mode === 'loud') {
      const started = safetyAudio.startSiren();
      setSirenPlaying(started);
    }

    // 2. Open pre-filled SMS composer to the target number
    const cleanTarget = targetNumber.replace(/[^\d+]/g, '');
    if (cleanTarget && smsLauncherRef.current) {
      const href = buildSmsShareUrl({
        phone: cleanTarget,
        lat: activeTicket ? activeTicket.alert.lat : coords.lat,
        lng: activeTicket ? activeTicket.alert.lng : coords.lng,
        sector: activeTicket ? activeTicket.alert.sector : sector,
        alertCode: ticketCode,
        note,
        lang,
      });
      smsLauncherRef.current.href = href;
      smsLauncherRef.current.click();
      setSmsRingStatus(
        isHi
          ? `${targetNumber} पर SMS अलर्ट संदेश तैयार हो गया है और अलार्म रिंग सक्रिय है। नीचे 'नंबर पर रिंग कॉल करें' बटन से तुरंत कॉल भी लगाएँ।`
          : `Alert ring active and SMS message prepared for ${targetNumber}. Tap "Ring Number Now" below to place the direct phone call.`,
      );
    }
  }

  async function submitSosAlert(triggerSmsRing = false) {
    const chosenTarget = targetAlertPhone.trim() || guardians[0]?.phone || '';
    if (triggerSmsRing && !chosenTarget) {
      setError(
        isHi
          ? 'SMS व रिंग अलर्ट भेजने के लिए कृपया लक्ष्य मोबाइल नंबर दर्ज करें।'
          : 'Please enter a target mobile number to send the SMS alert and ring.',
      );
      return;
    }

    setSubmitting(true);
    setError('');
    setSmsRingStatus('');
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          sector,
          reporterName: reporterName || 'Campus User',
          phone: phone || 'Not provided',
          targetAlertPhone: chosenTarget,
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

      const ticket = data as ActiveSosTicket;
      if (triggerSmsRing || chosenTarget) {
        triggerDeviceSmsAndRing(chosenTarget, ticket.alert.code);
      } else if (mode === 'loud') {
        const started = safetyAudio.startSiren();
        setSirenPlaying(started);
      }
      onAlertTriggered(ticket);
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
        safetyAudio.stopRingtone();
        setSirenPlaying(false);
        setRingingAlert(false);
        setSmsRingStatus('');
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

  function stopAllAudio() {
    safetyAudio.stopSiren();
    safetyAudio.stopRingtone();
    setSirenPlaying(false);
    setRingingAlert(false);
  }

  function toggleSiren() {
    if (sirenPlaying || ringingAlert) {
      stopAllAudio();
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
      if (!targetAlertPhone) {
        setTargetAlertPhone(data.contact.phone);
      }
      setNewGuardianName('');
      setNewGuardianRelation('');
      setNewGuardianPhone('');
      setNewGuardianEmail('');
      setGuardianStatus(
        isHi
          ? 'अभिभावक को आपातकालीन सूचना सूची में सहेजा गया।'
          : 'Guardian saved to emergency SMS & ring list.',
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
  const effectiveTargetPhone = targetAlertPhone.trim() || guardians[0]?.phone || '';
  const cleanTargetTel = effectiveTargetPhone.replace(/[^\d+]/g, '');

  const directSmsUrl = buildSmsShareUrl({
    phone: effectiveTargetPhone,
    lat: activeLat,
    lng: activeLng,
    sector: activeSector,
    alertCode: activeTicket?.alert.code,
    note,
    lang,
  });

  const whatsappUrl = buildWhatsAppShareUrl({
    lat: activeLat,
    lng: activeLng,
    sector: activeSector,
    alertCode: activeTicket?.alert.code,
    note,
    lang,
  });
  const mapsUrl = `https://maps.google.com/?q=${activeLat},${activeLng}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hidden safe anchor for opening native sms:<number>?body=... without window.open */}
      <a ref={smsLauncherRef} href={directSmsUrl} className="hidden" aria-hidden="true">
        Launch SMS
      </a>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-rose-700">
            {isHi ? 'आपातकालीन SMS, रिंग व SOS प्रतिक्रिया · भारत' : 'Emergency SMS, Ring & Panic Response · India'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {isHi ? 'SOS पैनिक, SMS अलर्ट व रिंग कंसोल' : 'SOS Panic, Direct SMS Alert & Ring Console'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isHi
              ? 'लक्ष्य मोबाइल नंबर पर तुरंत अलर्ट रिंग व लाइव GPS के साथ SMS भेजें, कोलकाता या भारत के किसी भी हिस्से का स्थान चुनें, या 100 / 112 / 1091 पर कॉल करें।'
              : 'Send an urgent SMS alert with live GPS to any number and trigger a loud ring & direct phone call, choose exact Kolkata or All-India coordinates, or dial 100 / 112 / 1091.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <LanguageToggle />
          <button
            type="button"
            onClick={() => setShowIndiaMapPicker((v) => !v)}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:border-slate-900 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapIcon className="w-4 h-4 text-slate-700" />
            {showIndiaMapPicker
              ? isHi
                ? 'भारत मानचित्र बंद करें'
                : 'Hide India Map'
              : isHi
                ? 'कोलकाता / भारत मानचित्र चुनें'
                : 'Kolkata & India Map Picker'}
          </button>
          <button
            type="button"
            onClick={detectBrowserGps}
            className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-rose-400" />
            {isHi ? 'लाइव GPS पिन करें' : 'Lock Live Device GPS'}
          </button>
        </div>
      </div>

      {showIndiaMapPicker && (
        <IndiaGoogleMapPanel
          compact
          onLocationChange={(loc) => {
            setCoords({
              lat: loc.lat,
              lng: loc.lng,
              source: loc.label,
              accuracyMeters: loc.accuracyMeters ?? null,
            });
          }}
        />
      )}

      {/* One-Tap Indian & Kolkata Emergency Helplines Bar */}
      <section
        aria-label="Indian & Kolkata Emergency Quick-Dial Helplines"
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-slate-950">
            {isHi ? 'एक-टैप भारतीय व कोलकाता पुलिस हेल्पलाइन (टोल-फ्री)' : 'One-Tap India & Kolkata Police Helplines (Toll-Free)'}
          </p>
          <p className="text-xs text-slate-500">
            {isHi
              ? 'कोलकाता लालबाजार पुलिस (100), ERSS (112), महिला सहायता (1091/181) से तुरंत जुड़ें'
              : 'Connect directly with Kolkata Police (100), All-India ERSS (112), or Women Helpline (1091)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="tel:112"
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">112</span> · {isHi ? 'ERSS आपात' : 'ERSS'}
          </a>
          <a
            href="tel:100"
            className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">100</span> · {isHi ? 'कोलकाता पुलिस' : 'Kolkata Police'}
          </a>
          <a
            href="tel:1091"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">1091</span> · {isHi ? 'महिला' : 'Women'}
          </a>
          <a
            href="tel:181"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">181</span> · NCW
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
        {/* Left: Primary SOS Panic & Direct SMS + Ring Console */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                {isHi ? 'SOS डिस्पैच, SMS व रिंग मोड' : 'SOS Dispatch, SMS & Ring Mode'}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                {coords.source}: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                {typeof coords.accuracyMeters === 'number' ? ` · ±${coords.accuracyMeters}m` : ''}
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
                <Volume2 className="w-3.5 h-3.5" /> {isHi ? 'लाउड रिंग व SOS' : 'Loud Ring & SOS'}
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
              {/* Direct SMS & Ring Target Number Box */}
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="target-alert-phone" className="text-xs font-bold text-slate-950">
                    {isHi
                      ? 'SMS अलर्ट व रिंग कॉल भेजने के लिए मोबाइल नंबर'
                      : 'Target Mobile Number for SMS Alert & Ring Call'}
                  </label>
                  <span className="text-[11px] text-rose-700 font-medium">
                    {isHi ? 'नंबर पर अलर्ट संदेश व रिंग दोनों चालू होंगे' : 'Triggers alert ring + pre-filled SMS & direct call'}
                  </span>
                </div>
                <input
                  id="target-alert-phone"
                  type="tel"
                  value={targetAlertPhone}
                  onChange={(e) => setTargetAlertPhone(e.target.value)}
                  placeholder="+91 98300 00000"
                  className="w-full rounded-xl border border-rose-300 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-950 focus:outline-none focus:ring-2 focus:ring-rose-600"
                />
                {guardians.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-600 mr-1">
                      {isHi ? 'त्वरित चुनें:' : 'Quick-select:'}
                    </span>
                    {guardians.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setTargetAlertPhone(g.phone)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                          targetAlertPhone === g.phone
                            ? 'bg-slate-950 text-white border-slate-950'
                            : 'bg-white text-slate-800 border-slate-300 hover:border-slate-900'
                        }`}
                      >
                        {g.name} ({g.phone})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'राज्य / केंद्र शासित प्रदेश (36)' : 'State / Union Territory (All 36)'}
                  </label>
                  <select
                    value={stateCode}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {INDIA_STATES_AND_UTS.map((region) => (
                      <option key={region.code} value={region.code}>
                        {isHi ? region.nameHi : region.nameEn} ({region.type === 'State' ? (isHi ? 'राज्य' : 'State') : 'UT'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'प्रमुख शहर / जिला केंद्र' : 'City / District Hub'}
                  </label>
                  <select
                    value={selectedCityName}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {activeStateObj.cities.map((city) => (
                      <option key={city.name} value={city.name}>
                        {isHi ? city.nameHi : city.name} ({city.kind})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'कोलकाता 12 सटीक जोन (तुरंत लोकेशन सेट करें)' : 'Kolkata Precision Zone (12 Hubs)'}
                  </label>
                  <select
                    value={kolkataZoneId}
                    onChange={(e) => handleKolkataZoneChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {KOLKATA_PRECISION_ZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {isHi ? z.nameHi : z.name} — {z.stationNote}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'निकटतम सेक्टर / थाना क्षेत्र' : 'Police / Transit Sector'}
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
                    placeholder={isHi ? 'जैसे, ऋतुपर्णा सेन' : 'e.g., Rituparna Sen'}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isHi ? 'आपका कॉलबैक नंबर (+91, वैकल्पिक)' : 'Your Callback Mobile (+91, Optional)'}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98301 44210"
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
                        ? 'जैसे, पार्क स्ट्रीट मेट्रो गेट 2 के पास मदद चाहिए'
                        : 'e.g., Need help near Park Street Metro Gate 2 / Salt Lake Sec V'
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
                        void submitSosAlert(true);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
                    >
                      {isHi ? 'अभी SMS व रिंग भेजें' : 'Send SMS & Ring Immediately'}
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
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitSosAlert(true)}
                      className="flex-1 py-4 px-6 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-base transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    >
                      <MessageSquare className="w-5 h-5" />
                      {submitting
                        ? isHi
                          ? 'अलर्ट भेजा जा रहा है...'
                          : 'Sending Alert & Ringing...'
                        : isHi
                          ? 'SMS अलर्ट भेजें व रिंग करें'
                          : 'Send SMS Alert & Ring Number'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setCountdown(3)}
                      className="py-4 px-5 rounded-2xl border border-rose-300 hover:bg-rose-50 text-rose-700 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <ShieldAlert className="w-4 h-4" />
                      {isHi ? '3s SOS काउंटडाउन' : '3s SOS Countdown'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {cleanTargetTel && (
                      <a
                        href={`tel:${cleanTargetTel}`}
                        className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <PhoneCall className="w-4 h-4 text-emerald-400" />
                        {isHi ? `${effectiveTargetPhone} पर रिंग कॉल करें` : `Ring Call ${effectiveTargetPhone}`}
                      </a>
                    )}
                    <a
                      href={directSmsUrl}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-rose-600" />
                      {isHi ? 'SMS संदेश खोलें' : 'Open SMS Message'}
                    </a>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {isHi ? 'WhatsApp लाइव लोकेशन' : 'Share on WhatsApp'}
                    </a>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Google Maps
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
                    {isHi ? 'SOS प्रसारण व रिंग सक्रिय' : 'SOS Broadcast & Ring Active'} ·{' '}
                    {activeTicket.alert.mode === 'silent'
                      ? isHi
                        ? 'साइलेंट मोड'
                        : 'Silent Mode'
                      : isHi
                        ? 'लाउड रिंग मोड'
                        : 'Loud Ring Mode'}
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

                <div className="flex flex-wrap gap-2">
                  {(sirenPlaying || ringingAlert) && (
                    <button
                      type="button"
                      onClick={stopAllAudio}
                      className="px-3.5 py-2.5 rounded-xl border border-rose-300 bg-white text-rose-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <VolumeX className="w-4 h-4" />
                      {isHi ? 'रिंग/सायरन बंद करें' : 'Mute Ring/Siren'}
                    </button>
                  )}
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
              </div>

              {smsRingStatus && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 font-medium">
                  {smsRingStatus}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {cleanTargetTel && (
                  <a
                    href={`tel:${cleanTargetTel}`}
                    className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <PhoneCall className="w-4 h-4 text-emerald-400" />
                    {isHi ? `${effectiveTargetPhone} पर रिंग करें` : `Ring ${effectiveTargetPhone} Now`}
                  </a>
                )}
                <a
                  href={directSmsUrl}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageSquare className="w-4 h-4" />
                  {isHi ? `${effectiveTargetPhone || 'संपर्क'} को SMS भेजें` : `Send SMS to ${effectiveTargetPhone || 'Contact'}`}
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  {isHi ? 'WhatsApp SOS पिन' : 'WhatsApp SOS Pin'}
                </a>
                <a
                  href="tel:112"
                  className="px-4 py-2.5 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {isHi ? '112 पर कॉल करें' : 'Call 112'}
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
                      : `Dispatch Center · Unit ${activeTicket.nearestUnit} en route (ETA ~2 min)`}
                  </li>
                  {activeTicket.notifiedGuardians.map((g) => (
                    <li key={g}>
                      {isHi ? `SMS व रिंग अलर्ट कतार में: ${g}` : `SMS & Ring Alert queued: ${g}`}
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
                  {isHi ? 'तेज़ सायरन व रिंग अलार्म' : 'Acoustic Deterrent Siren & Ring'}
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
                  sirenPlaying || ringingAlert
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-slate-950 text-white hover:bg-slate-800'
                }`}
              >
                {sirenPlaying || ringingAlert ? (
                  <>
                    <VolumeX className="w-4 h-4" /> {isHi ? 'अलार्म रोकें' : 'Stop Alarm'}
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

      {/* Trusted Emergency Guardians with Direct SMS & Ring Buttons */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              {isHi ? 'विश्वसनीय आपातकालीन संपर्क (SMS व रिंग कॉल)' : 'Trusted Emergency Contacts (Direct SMS & Ring)'}
            </h2>
            <p className="text-xs text-slate-600">
              {isHi
                ? 'किसी भी संपर्क को तुरंत अलर्ट SMS भेजें या एक टैप में रिंग कॉल करें।'
                : 'Send an immediate GPS SMS alert or ring call any saved guardian in one tap.'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {guardians.length} {isHi ? 'संपर्क सक्रिय' : 'Contacts Active'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {guardians.map((g) => {
            const cleanTel = g.phone.replace(/[^\d+]/g, '');
            const gSmsHref = buildSmsShareUrl({
              phone: g.phone,
              lat: activeLat,
              lng: activeLng,
              sector: activeSector,
              alertCode: activeTicket?.alert.code,
              note,
              lang,
            });
            return (
              <div
                key={g.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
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

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <a
                    href={gSmsHref}
                    onClick={() => {
                      safetyAudio.startRingtone();
                      setRingingAlert(true);
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {isHi ? 'SMS व रिंग' : 'SMS & Ring'}
                  </a>
                  <a
                    href={`tel:${cleanTel}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    {isHi ? 'कॉल' : 'Ring'}
                  </a>
                </div>
              </div>
            );
          })}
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
              placeholder="+91 98300 44210"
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
