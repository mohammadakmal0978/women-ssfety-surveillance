import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type AppLanguage = 'en' | 'hi';

export interface IndianCityPreset {
  id: string;
  labelEn: string;
  labelHi: string;
  lat: number;
  lng: number;
}

export const INDIAN_CITY_PRESETS: IndianCityPreset[] = [
  {
    id: 'delhi',
    labelEn: 'New Delhi (North Campus)',
    labelHi: 'नई दिल्ली (नॉर्थ कैंपस)',
    lat: 28.6139,
    lng: 77.209,
  },
  {
    id: 'mumbai',
    labelEn: 'Mumbai (Powai / Fort)',
    labelHi: 'मुंबई (पवई / फोर्ट)',
    lat: 19.1334,
    lng: 72.9133,
  },
  {
    id: 'bengaluru',
    labelEn: 'Bengaluru (Indiranagar / Koramangala)',
    labelHi: 'बेंगलुरु (इंदिरानगर / कोरमंगला)',
    lat: 12.9716,
    lng: 77.5946,
  },
  {
    id: 'hyderabad',
    labelEn: 'Hyderabad (Gachibowli)',
    labelHi: 'हैदराबाद (गच्चीबावली)',
    lat: 17.4401,
    lng: 78.3489,
  },
  {
    id: 'pune',
    labelEn: 'Pune (Shivajinagar)',
    labelHi: 'पुणे (शिवाजीनगर)',
    lat: 18.5308,
    lng: 73.8475,
  },
  {
    id: 'chennai',
    labelEn: 'Chennai (Guindy)',
    labelHi: 'चेन्नई (गिंडी)',
    lat: 13.0067,
    lng: 80.2206,
  },
];

export const INDIAN_HELPLINES = [
  {
    id: '112',
    labelEn: 'All-India Emergency Response (ERSS)',
    labelHi: 'अखिल भारतीय आपातकालीन सेवा (ERSS)',
    number: '112',
    locationEn: 'Police · Ambulance · Fire (24x7 Toll-Free)',
    locationHi: 'पुलिस · एम्बुलेंस · दमकल (24x7 टोल-फ्री)',
  },
  {
    id: '1091',
    labelEn: 'National Women Helpline',
    labelHi: 'राष्ट्रीय महिला हेल्पलाइन',
    number: '1091',
    locationEn: '24x7 Police Women Safety Control Room',
    locationHi: '24x7 महिला सुरक्षा पुलिस नियंत्रण कक्ष',
  },
  {
    id: '181',
    labelEn: 'NCW / State Women Helpline',
    labelHi: 'राष्ट्रीय महिला आयोग / राज्य हेल्पलाइन',
    number: '181',
    locationEn: 'Distress Support, Legal Aid & Safe Shelter',
    locationHi: 'आपात सहायता, कानूनी मदद व सुरक्षित आश्रय',
  },
  {
    id: '1930',
    labelEn: 'National Cyber Crime Helpline',
    labelHi: 'राष्ट्रीय साइबर अपराध हेल्पलाइन',
    number: '1930',
    locationEn: 'Online Stalking, Morphing & Harassment',
    locationHi: 'ऑनलाइन स्टॉकिंग व साइबर उत्पीड़न शिकायत',
  },
  {
    id: 'campus',
    labelEn: 'Campus & Kolkata Police Control',
    labelHi: 'कैंपस व कोलकाता पुलिस नियंत्रण',
    number: '100',
    locationEn: 'Lalbazar / Local Police Control Room · 1800-11-1091',
    locationHi: 'लालबाजार / स्थानीय पुलिस नियंत्रण कक्ष · 1800-11-1091',
  },
];

export function formatIstDateTime(isoOrDate: string): string {
  try {
    const date = new Date(isoOrDate);
    if (Number.isNaN(date.getTime())) return isoOrDate;
    return `${new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(date)} IST`;
  } catch {
    return isoOrDate;
  }
}

export function buildEmergencyAlertMessage(params: {
  lat: number;
  lng: number;
  sector: string;
  alertCode?: string;
  note?: string;
  lang?: AppLanguage;
}): string {
  const mapUrl = `https://maps.google.com/?q=${params.lat},${params.lng}`;
  const extra = params.note?.trim() ? `\nNote: ${params.note.trim()}` : '';
  return params.lang === 'hi'
    ? `आपातकालीन SOS मदद चाहिए!${params.alertCode ? ` (${params.alertCode})` : ''}\nस्थान: ${params.sector}${extra}\nलाइव GPS लोकेशन: ${mapUrl}\nकृपया तुरंत कॉल करें या 112 / 1091 पर संपर्क करें।`
    : `URGENT SOS ALERT${params.alertCode ? ` (${params.alertCode})` : ''} — I need immediate help.\nLocation: ${params.sector}${extra}\nLive GPS: ${mapUrl}\nPlease ring back or call 112 / 1091 immediately.`;
}

export function buildWhatsAppShareUrl(params: {
  lat: number;
  lng: number;
  sector: string;
  alertCode?: string;
  note?: string;
  lang?: AppLanguage;
}): string {
  const text = buildEmergencyAlertMessage(params);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildSmsShareUrl(params: {
  phone: string;
  lat: number;
  lng: number;
  sector: string;
  alertCode?: string;
  note?: string;
  lang?: AppLanguage;
}): string {
  const cleanPhone = params.phone.replace(/[^\d+]/g, '');
  const text = buildEmergencyAlertMessage(params);
  return `sms:${cleanPhone}?body=${encodeURIComponent(text)}`;
}

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
});

const STORAGE_KEY = 'hersignal_lang';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang: setLangState }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  return (
    <div
      role="group"
      aria-label="Language selector"
      className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          lang === 'en' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
        }`}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          lang === 'hi' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}
