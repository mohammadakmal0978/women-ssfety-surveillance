import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

export type AppSection = 'home' | 'sos' | 'surveillance' | 'report' | 'admin' | 'contact';

interface NavbarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  hasActiveSos: boolean;
}

const NAV_ITEMS: Array<{ id: AppSection; en: string; hi: string }> = [
  { id: 'home', en: 'Home', hi: 'होम' },
  { id: 'surveillance', en: 'Surveillance', hi: 'निगरानी' },
  { id: 'report', en: 'Report', hi: 'रिपोर्ट' },
  { id: 'admin', en: 'Admin', hi: 'एडमिन' },
  { id: 'contact', en: 'Helplines', hi: 'हेल्पलाइन' },
];

export function Navbar({ activeSection, onNavigate, hasActiveSos }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang } = useLanguage();

  const handleSelect = (section: AppSection) => {
    onNavigate(section);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="text-xl font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 cursor-pointer"
        >
          HerSignal
        </button>

        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-slate-950 border-slate-950 font-semibold'
                    : 'border-transparent hover:text-slate-950 hover:border-slate-300'
                }`}
              >
                {lang === 'hi' ? item.hi : item.en}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('sos')}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
          >
            {hasActiveSos
              ? lang === 'hi'
                ? 'सक्रिय SOS'
                : 'Active SOS'
              : lang === 'hi'
                ? 'आपात SOS'
                : 'Emergency SOS'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'bg-slate-100 text-slate-950 font-semibold' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {lang === 'hi' ? item.hi : item.en}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
