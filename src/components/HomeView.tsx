import { ArrowRight, Code2, Compass, MapPin, Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { MEDIA_ASSETS } from '../data/assets';
import { LanguageToggle, useLanguage } from '../i18n/LanguageContext';
import type { DashboardOverview } from '../types';
import type { AppSection } from './Navbar';

interface HomeViewProps {
  overview: DashboardOverview | null;
  onNavigate: (section: AppSection) => void;
  onOpenCodeExport: () => void;
  onOpenDriveVault: () => void;
}

export function HomeView({
  overview,
  onNavigate,
  onOpenCodeExport,
  onOpenDriveVault,
}: HomeViewProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [sosImgFailed, setSosImgFailed] = useState(false);
  const [escortImgFailed, setEscortImgFailed] = useState(false);
  const [commandImgFailed, setCommandImgFailed] = useState(false);

  const availableUnits = overview?.stats.availableUnits ?? 3;
  const avgEta = overview?.stats.avgResponseMinutes ?? 2.4;
  const resolvedIncidents = overview?.stats.resolvedIncidentsCount ?? 1;

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-2xl p-6 sm:p-10">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium tracking-wide text-slate-500">
                  {isHi
                    ? 'महिला सुरक्षा निगरानी · 112 / 1091 इंडिया नेटवर्क · IST'
                    : 'Women Safety Surveillance · India 112 / 1091 · Campus Network'}
                </p>
                <LanguageToggle />
              </div>

              <h1 className="text-[clamp(2.1rem,3.8vw,3.35rem)] font-bold tracking-tight leading-[1.08] text-slate-950 text-balance">
                {isHi
                  ? 'तत्काल सुरक्षा और स्मार्ट कैंपस निगरानी प्रणाली।'
                  : 'Immediate protection and smart campus surveillance.'}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {isHi
                  ? 'HerSignal एक-टैप SOS पैनिक अलर्ट, तुरंत SMS व रिंग कॉल, सभी 28 राज्यों व 8 UT का लाइव GPS मानचित्र, कोलकाता सटीक सेक्टर कवरेज और शक्ति पैट्रोल डिस्पैच को एक सुरक्षित पोर्टल में जोड़ता है।'
                  : 'HerSignal connects one-tap SOS panic triggers, direct SMS alert & ring-call dispatch, all-India live GPS mapping across 28 States & 8 UTs with Kolkata 12-zone precision, and Shakti patrol response.'}
              </p>
            </div>

            <div className="pt-8 space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('sos')}
                  className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                >
                  <ShieldAlert className="w-4 h-4" />
                  {isHi ? 'SOS पैनिक कंसोल खोलें' : 'Open SOS Panic Console'}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('surveillance')}
                  className="px-5 py-3 rounded-xl border border-slate-300 hover:border-slate-900 text-slate-800 font-medium text-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isHi ? 'लाइव भारत GPS मानचित्र देखें' : 'View Live India GPS Map'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Direct Indian Helpline Quick Dial */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700 pt-2">
                <span className="font-semibold text-slate-950 inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-rose-600" />
                  {isHi ? 'आपातकालीन कॉल:' : 'Direct India Helplines:'}
                </span>
                <a href="tel:112" className="font-mono font-semibold text-rose-700 hover:underline">
                  112 ({isHi ? 'पुलिस/एम्बुलेंस' : 'ERSS'})
                </a>
                <span aria-hidden="true">·</span>
                <a href="tel:1091" className="font-mono font-semibold text-rose-700 hover:underline">
                  1091 ({isHi ? 'महिला हेल्पलाइन' : 'Women'})
                </a>
                <span aria-hidden="true">·</span>
                <a href="tel:181" className="font-mono font-semibold text-slate-800 hover:underline">
                  181 (NCW)
                </a>
                <span aria-hidden="true">·</span>
                <a href="tel:1930" className="font-mono font-semibold text-slate-800 hover:underline">
                  1930 ({isHi ? 'साइबर क्राइम' : 'Cyber'})
                </a>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <a href="#about-system" className="hover:text-slate-900 underline-offset-4 hover:underline">
                  {isHi ? 'सिस्टम आर्किटेक्चर' : 'System Architecture'}
                </a>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="hover:text-slate-900 underline-offset-4 hover:underline cursor-pointer"
                >
                  {isHi ? 'घटना रिपोर्ट / ICC' : 'Submit Incident / ICC'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenDriveVault}
                  className="hover:text-slate-900 underline-offset-4 hover:underline cursor-pointer"
                >
                  {isHi ? 'Google Drive साक्ष्य वॉल्ट' : 'Google Drive Evidence Vault'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenCodeExport}
                  className="hover:text-slate-900 underline-offset-4 hover:underline cursor-pointer"
                >
                  {isHi ? 'HTML / CSS / JS कोड' : 'HTML / CSS / JS Source Bundle'}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[300px] lg:min-h-[460px]">
            {!heroImgFailed ? (
              <img
                src={MEDIA_ASSETS.heroCampus}
                alt="Campus pedestrian walkway illuminated at dusk with an emergency blue-light safety tower"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-900 to-slate-800 text-slate-200">
                <ShieldCheck className="w-12 h-12 text-rose-500 mb-3" />
                <p className="text-sm font-medium">
                  {isHi ? 'कैंपस इमरजेंसी सुरक्षा कॉरिडोर' : 'Campus Emergency Blue-Light Corridor'}
                </p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8 text-white">
              <p className="text-xs text-slate-300 font-medium">
                {isHi
                  ? 'पिंक पुलिस बूथ कॉरिडोर · नॉर्थ गेट से गर्ल्स हॉस्टल ब्लॉक B'
                  : 'Pink Booth Corridor · North Gate to Women Hostel Block B'}
              </p>
              <p className="mt-1 text-lg sm:text-xl font-semibold font-display">
                {isHi
                  ? 'रात्रि प्रकाश व्यवस्था और सुरक्षा इंटरकॉम व शक्ति गश्ती दल तक तुरंत पहुँच'
                  : 'Continuous pathway illumination with instant security intercom & Shakti patrol reach'}
              </p>
            </div>
          </div>
        </div>

        {/* 4-Column Operational Strip below hero split */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'संपूर्ण भारत GPS कवरेज' : 'All-India GPS Coverage'}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-950 font-mono tabular-nums">
              28 + 8 UT
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isHi ? '4,000+ शहर व कोलकाता 12-जोन मैप' : '4,000+ cities & Kolkata 12-zone precision'}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'शक्ति पैट्रोल इकाइयाँ' : 'Shakti Patrol Ready'}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-950 font-mono tabular-nums">
              {availableUnits} {isHi ? 'इकाइयाँ' : 'Units'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isHi ? 'GPS से जुड़ी महिला सुरक्षा टीमें' : 'GPS-tracked women patrol responders'}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'औसत पहुँच समय' : 'Median Dispatch ETA'}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-950 font-mono tabular-nums">
              {avgEta.toFixed(1)} min
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isHi ? 'SOS अलर्ट से यूनिट डिस्पैच तक' : 'From SOS trigger to unit assignment'}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'निपटारा किए गए मामले' : 'Resolved Cases'}
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-950 font-mono tabular-nums">
              {resolvedIncidents} {isHi ? 'सुलझे' : 'Closed'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isHi ? 'सत्यापित सुरक्षा व रखरखाव लॉग' : 'Verified maintenance & safety logs'}
            </p>
          </div>
        </div>
      </section>

      {/* Core Capabilities Asymmetric Bento */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            {isHi
              ? 'त्वरित प्रतिक्रिया के लिए चार समन्वित सुरक्षा कवच'
              : 'Four coordinated safeguards built for rapid response'}
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            {isHi
              ? 'हर SOS अलर्ट, SMS/रिंग कॉल और लाइव GPS पिन एक एकीकृत प्रणाली से जुड़ता है ताकि छात्राओं और नागरिकों को तुरंत सहायता मिले।'
              : 'Every alert, SMS & ring trigger, and live GPS pin routes through a unified safety workflow so no signal is lost between commuters, students, and dispatchers.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <article className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-7 p-7 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-rose-700">
                  {isHi
                    ? '01. त्वरित पैनिक, साइलेंट SOS व WhatsApp अलर्ट'
                    : '01. Instant Panic, Discreet SOS & WhatsApp Share'}
                </p>
                <h3 className="text-xl font-semibold text-slate-950">
                  {isHi
                    ? 'लाउड सायरन या साइलेंट मोड के साथ वन-टैप SOS प्रसारण'
                    : 'One-tap SOS broadcast with Loud Deterrent or Silent Mode'}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isHi
                    ? 'लाइव GPS निर्देशांक कैप्चर करता है, माता-पिता/अभिभावकों को WhatsApp व SMS लिंक भेजता है, निकटतम शक्ति गश्ती दल को जोड़ता है, और माँ/वार्डन की नकली कॉल (Fake Call) सुविधा देता है।'
                    : 'Captures live GPS coordinates across Indian cities and campuses, shares a Google Maps pin on WhatsApp with guardians, assigns the closest Shakti patrol unit, and includes a realistic Maa/Warden Fake Call screen.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {isHi ? '3s कैंसल गार्ड · 112 / 1091 डायरेक्ट कॉल' : '3s cancel guard · 112 / 1091 quick-dial'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('sos')}
                  className="text-sm font-semibold text-rose-700 hover:text-rose-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isHi ? 'SOS टूल खोलें' : 'Launch SOS Tools'} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-5 relative aspect-[4/3] md:aspect-auto bg-slate-900 min-h-[220px]">
              {!sosImgFailed ? (
                <img
                  src={MEDIA_ASSETS.featureSosMobile}
                  alt="University student walking confidently on an illuminated campus path at dusk with her smartphone"
                  referrerPolicy="no-referrer"
                  onError={() => setSosImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-900 text-slate-300">
                  <ShieldAlert className="w-8 h-8 text-rose-500 mb-2" />
                  <p className="text-xs font-medium">Mobile SOS Protection</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-2xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-500">
                {isHi ? '02. लाइव GPS ट्रैकिंग' : '02. Live GPS Tracking'}
              </p>
              <h3 className="text-xl font-semibold text-slate-950">
                {isHi ? 'सेक्टर मानचित्र और पिंक पुलिस बूथ रूटिंग' : 'Real-time sector map & Pink Booth routing'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHi
                  ? 'सक्रिय शक्ति पैट्रोल इकाइयों को ट्रैक करें, रोशन पिंक पुलिस बूथ व वार्डन डेस्क खोजें, और अपना लाइव GPS पिन करें।'
                  : 'Track active Shakti & Durga patrol units, locate Pink Police Booths and Hostel Warden posts, and pin live user coordinates on the grid.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('surveillance')}
              className="text-sm font-semibold text-slate-900 hover:text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-4 h-4" /> {isHi ? 'लाइव मैप खोलें' : 'Open Live Map'}
            </button>
          </article>

          <article className="bg-white border border-slate-200 rounded-2xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-500">
                {isHi ? '03. कोलकाता व अखिल भारतीय मानचित्र' : '03. Kolkata & India Precision Map'}
              </p>
              <h3 className="text-xl font-semibold text-slate-950">
                {isHi ? 'कोलकाता 12-जोन और 4,000+ शहर GPS खोज' : 'Kolkata 12-zone & 4,000+ city GPS search'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHi
                  ? 'लालबाजार पुलिस मुख्यालय, पार्क स्ट्रीट, सॉल्ट लेक सेक्टर V, जादवपुर, न्यू टाउन व भारत के किसी भी कस्बे का सटीक मानचित्र देखें।'
                  : 'Inspect Lalbazar HQ, Park Street, Salt Lake Sector V, Jadavpur, New Town, and search across all 28 States, 8 UTs, and 4,000+ Indian towns.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('surveillance')}
              className="text-sm font-semibold text-slate-900 hover:text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-4 h-4" /> {isHi ? 'कोलकाता व इंडिया मैप खोलें' : 'Explore India & Kolkata Map'}
            </button>
          </article>

          <article className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-5 relative aspect-[4/3] md:aspect-auto bg-slate-900 min-h-[220px]">
              {!escortImgFailed ? (
                <img
                  src={MEDIA_ASSETS.featurePatrolEscort}
                  alt="Campus safety patrol officer escorting two women students along a brightly lit evening promenade"
                  referrerPolicy="no-referrer"
                  onError={() => setEscortImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-900 text-slate-300">
                  <ShieldCheck className="w-8 h-8 text-emerald-400 mb-2" />
                  <p className="text-xs font-medium">Verified Campus Escort</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />
            </div>

            <div className="md:col-span-7 p-7 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  {isHi
                    ? '04. घटना रिपोर्टिंग, ICC मार्गदर्शन व सेफ वॉक एस्कॉर्ट'
                    : '04. Incident Reporting, ICC / Zero-FIR Guidance & Safe Escort'}
                </p>
                <h3 className="text-xl font-semibold text-slate-950">
                  {isHi
                    ? 'गुमनाम शिकायत लॉगिंग और रात्रि सुरक्षा एस्कॉर्ट बुकिंग'
                    : 'Anonymous hazard logging and officer-verified case tracking'}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isHi
                    ? 'छेड़छाड़, पीछा करना, खराब स्ट्रीट लाइट या अनधिकृत प्रवेश की रिपोर्ट करें और तुरंत Case ID प्राप्त करें। देर शाम हॉस्टल या मेट्रो गेट तक जाने के लिए सुरक्षा एस्कॉर्ट भी बुक करें।'
                    : 'Report harassment, stalking, broken corridor lights, or unauthorized entry with an instant Case ID (INC-2026-XXXX), Zero-FIR & ICC guidance, or schedule a verified evening walk escort.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {isHi ? 'प्रशासनिक समीक्षा के बाद सार्वजनिक अपडेट' : 'Public advisories update after admin review'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="text-sm font-semibold text-slate-900 hover:text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isHi ? 'रिपोर्ट दर्ज या ट्रैक करें' : 'File or Track Report'} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* About System & Documentation */}
      <section
        id="about-system"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-14"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-medium text-slate-500">
              {isHi ? 'HerSignal के बारे में' : 'About HerSignal'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
              {isHi
                ? 'भारतीय कैंपस और शहरी सुरक्षा के लिए निर्मित पूर्ण महिला सुरक्षा प्रणाली'
                : 'Engineered as a complete full-stack women safety surveillance system'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {isHi
                ? 'भारतीय विश्वविद्यालयों, महिला हॉस्टलों और शहरी ट्रांजिट कॉरिडोर को ध्यान में रखकर बनाया गया—इसमें द्विभाषी (अंग्रेज़ी/हिन्दी) सपोर्ट, 112/1091/181/1930 हेल्पलाइन, WhatsApp लाइव लोकेशन शेयर और Google Drive साक्ष्य वॉल्ट शामिल है।'
                : 'Built for Indian universities, women hostels, and transit corridors, HerSignal pairs an accessible bilingual (English/Hindi) emergency frontend with an Express backend, role-protected dispatch controls, and browser sensor integrations.'}
            </p>
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
              {!commandImgFailed ? (
                <img
                  src={MEDIA_ASSETS.featureCommandCenter}
                  alt="Campus safety dispatch center monitoring live GPS sector maps and patrol units"
                  referrerPolicy="no-referrer"
                  onError={() => setCommandImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 bg-slate-900 text-slate-300 text-xs">
                  24/7 Campus Dispatch Operations Center
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />
              <p className="absolute bottom-3 left-4 right-4 text-xs text-slate-100 font-medium">
                {isHi
                  ? 'एकीकृत नियंत्रण कक्ष · लाइव GPS व पैट्रोल समन्वय'
                  : 'Unified Dispatch Center · Live GPS & Patrol Coordination'}
              </p>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenCodeExport}
                className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Code2 className="w-4 h-4" />
                {isHi
                  ? 'अलग HTML / CSS / JS फ़ाइलें देखें व डाउनलोड करें'
                  : 'View & Download Separate HTML / CSS / JS Files'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h3 className="text-base font-semibold text-slate-950">
                {isHi ? 'भारतीय हेल्पलाइन और WhatsApp SOS' : 'India Helplines & WhatsApp SOS'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHi
                  ? '112 (आपातकाल), 1091 (महिला हेल्पलाइन), 181 (NCW) और 1930 (साइबर क्राइम) पर एक-टैप कॉल तथा WhatsApp पर Google Maps लोकेशन शेयरिंग।'
                  : 'Direct one-tap tel: calling for 112 (ERSS), 1091 (Women Helpline), 181 (NCW), and 1930 (Cyber Crime), plus instant WhatsApp live GPS sharing.'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h3 className="text-base font-semibold text-slate-950">
                {isHi ? 'बैकएंड API व डेटा संग्रहण' : 'Backend API & Storage'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHi
                  ? 'Express REST सर्वर SOS अलर्ट, घटना रिपोर्ट, विश्वसनीय अभिभावक संपर्क, एस्कॉर्ट टिकट और संपर्क संदेशों को सुरक्षित सहेजता है।'
                  : 'Express REST endpoints validate and persist SOS alerts, incident reports, trusted guardians, escort tickets, and contact inquiries to disk storage.'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h3 className="text-base font-semibold text-slate-950">
                {isHi ? 'गोपनीयता व सुरक्षा नियंत्रण' : 'Security & Privacy Controls'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHi
                  ? 'एडमिन डिस्पैच रूट्स में सॉल्टेड scrypt पासवर्ड हैशिंग और सुरक्षित टोकन का उपयोग होता है; गुमनाम रिपोर्ट में व्यक्तिगत विवरण छिपा रहता है।'
                  : 'Admin dispatch routes enforce salted scrypt password hashing and in-memory Bearer session tokens; anonymous incident reports omit personal identifiers.'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
              <h3 className="text-base font-semibold text-slate-950">
                {isHi ? 'अतिरिक्त सुरक्षा उपकरण' : 'Added Safeguards'}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHi
                  ? 'माँ/पापा/वार्डन नामों के साथ फेक कॉल सिम्युलेटर, तेज़ सायरन अलार्म, सेफ वॉक एस्कॉर्ट शेड्यूलर और भारतीय शहर GPS प्रीसेट शामिल हैं।'
                  : 'Includes a Maa/Papa/Warden Fake Incoming Call deterrent, acoustic siren, Safe Walk Escort scheduler, Indian city GPS presets, and IST timestamps.'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
