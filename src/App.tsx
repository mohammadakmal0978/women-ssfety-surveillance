import { useCallback, useEffect, useState } from 'react';
import { AdminControlView } from './components/AdminControlView';
import { CodeExportModal } from './components/CodeExportModal';
import { ContactView } from './components/ContactView';
import { HomeView } from './components/HomeView';
import { IncidentReportView } from './components/IncidentReportView';
import { type AppSection, Navbar } from './components/Navbar';
import { SosEmergencyView } from './components/SosEmergencyView';
import { SurveillanceView } from './components/SurveillanceView';
import { LanguageProvider, LanguageToggle, useLanguage } from './i18n/LanguageContext';
import type { DashboardOverview, PublicSosSummary } from './types';

interface ActiveSosTicket {
  alert: PublicSosSummary;
  receiptToken: string;
  nearestUnit: string;
  notifiedGuardians: string[];
}

function AppShell() {
  const { lang } = useLanguage();
  const [activeSection, setActiveSection] = useState<AppSection>('home');
  const [reportInitialTab, setReportInitialTab] = useState<'reports' | 'drive'>('reports');
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [activeTicket, setActiveTicket] = useState<ActiveSosTicket | null>(null);
  const [codeModalOpen, setCodeModalOpen] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/overview');
      if (!res.ok) return;
      const data = (await res.json()) as DashboardOverview;
      setOverview(data);
    } catch {
      // Transient fetch error ignored
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleNavigate = (section: AppSection, reportTab: 'reports' | 'drive' = 'reports') => {
    setReportInitialTab(reportTab);
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        hasActiveSos={Boolean(activeTicket)}
      />

      <main className="flex-1">
        {activeSection === 'home' && (
          <HomeView
            overview={overview}
            onNavigate={handleNavigate}
            onOpenCodeExport={() => setCodeModalOpen(true)}
            onOpenDriveVault={() => handleNavigate('report', 'drive')}
          />
        )}

        {activeSection === 'sos' && (
          <SosEmergencyView
            activeTicket={activeTicket}
            onAlertTriggered={(ticket) => {
              setActiveTicket(ticket);
              void loadOverview();
            }}
            onAlertCancelled={() => {
              setActiveTicket(null);
              void loadOverview();
            }}
          />
        )}

        {activeSection === 'surveillance' && (
          <SurveillanceView overview={overview} onRefresh={() => void loadOverview()} />
        )}

        {activeSection === 'report' && <IncidentReportView initialTab={reportInitialTab} />}

        {activeSection === 'admin' && (
          <AdminControlView onGlobalRefresh={() => void loadOverview()} />
        )}

        {activeSection === 'contact' && <ContactView />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-950 font-display">HerSignal</p>
            <p>
              {lang === 'hi'
                ? 'महिला सुरक्षा निगरानी व कैंपस आपातकालीन प्रतिक्रिया प्रणाली (भारत · IST)'
                : 'Women Safety Surveillance & Campus Emergency Response System (India · IST)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-slate-950 cursor-pointer"
            >
              {lang === 'hi' ? 'होम' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('sos')}
              className="hover:text-slate-950 cursor-pointer"
            >
              {lang === 'hi' ? 'SOS मदद' : 'SOS Feature'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('surveillance')}
              className="hover:text-slate-950 cursor-pointer"
            >
              {lang === 'hi' ? 'लाइव निगरानी' : 'Live Surveillance'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('report')}
              className="hover:text-slate-950 cursor-pointer"
            >
              {lang === 'hi' ? 'शिकायत दर्ज करें' : 'Report Incident'}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('contact')}
              className="hover:text-slate-950 cursor-pointer"
            >
              {lang === 'hi' ? '24/7 हेल्पलाइन: 1091 / 112 / 181' : '24/7 Helpline: 1091 / 112 / 181'}
            </button>
            <button
              type="button"
              onClick={() => setCodeModalOpen(true)}
              className="hover:text-slate-950 underline underline-offset-4 cursor-pointer"
            >
              HTML / CSS / JS
            </button>
            <LanguageToggle />
          </div>
        </div>
      </footer>

      <CodeExportModal open={codeModalOpen} onClose={() => setCodeModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  );
}
