import { FileText, HardDrive, Scale, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SECTOR_OPTIONS } from '../data/assets';
import { LanguageToggle, formatIstDateTime, useLanguage } from '../i18n/LanguageContext';
import type { IncidentCategory, IncidentSeverity, PublicIncidentReport } from '../types';
import { GoogleDriveVault } from './GoogleDriveVault';

const CATEGORY_LABELS: Array<{ value: IncidentCategory; en: string; hi: string }> = [
  { value: 'Harassment', en: 'Eve-Teasing / Harassment', hi: 'छेड़छाड़ / उत्पीड़न' },
  { value: 'Stalking', en: 'Stalking / Following', hi: 'पीछा करना (Stalking)' },
  { value: 'Suspicious Activity', en: 'Suspicious Activity', hi: 'संदिग्ध गतिविधि' },
  { value: 'Poor Lighting', en: 'Dark Spot / Poor Streetlight', hi: 'खराब स्ट्रीट लाइट / अंधेरा क्षेत्र' },
  { value: 'Medical Distress', en: 'Medical Distress', hi: 'चिकित्सा आपातकाल' },
  { value: 'Unauthorized Entry', en: 'Unauthorized Hostel / Gate Entry', hi: 'अनधिकृत प्रवेश' },
];

const SEVERITIES: IncidentSeverity[] = ['Low', 'Medium', 'High', 'Critical'];

interface IncidentReportViewProps {
  initialTab?: 'reports' | 'drive';
}

export function IncidentReportView({ initialTab = 'reports' }: IncidentReportViewProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [viewTab, setViewTab] = useState<'reports' | 'drive'>(initialTab);
  const [incidents, setIncidents] = useState<PublicIncidentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [category, setCategory] = useState<IncidentCategory>('Suspicious Activity');
  const [severity, setSeverity] = useState<IncidentSeverity>('High');
  const [sector, setSector] = useState<string>(SECTOR_OPTIONS[0]);
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [anonymous, setAnonymous] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [createdCaseId, setCreatedCaseId] = useState('');

  useEffect(() => {
    setViewTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    void loadIncidents();
  }, []);

  async function loadIncidents() {
    setLoading(true);
    try {
      const res = await fetch('/api/incidents');
      if (!res.ok) return;
      const data = (await res.json()) as { incidents: PublicIncidentReport[] };
      setIncidents(data.incidents);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setCreatedCaseId('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          severity,
          sector,
          occurredAt,
          anonymous,
          reporterName,
          reporterContact,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Unable to submit report.');
        return;
      }
      const created = data.incident as PublicIncidentReport;
      setIncidents((prev) => [created, ...prev]);
      setCreatedCaseId(created.caseId);
      setDescription('');
      setReporterName('');
      setReporterContact('');
    } catch {
      setFormError('Network error while submitting incident report.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredIncidents = incidents.filter((inc) => {
    const matchesStatus = statusFilter === 'All' || inc.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      inc.caseId.toLowerCase().includes(q) ||
      inc.sector.toLowerCase().includes(q) ||
      inc.category.toLowerCase().includes(q) ||
      inc.description.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {isHi
              ? 'सुरक्षा शिकायत, केस ट्रैकिंग व साक्ष्य वॉल्ट'
              : 'Safety Reporting, ICC / Zero-FIR Guidance & Evidence Vault'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {viewTab === 'drive'
              ? isHi
                ? 'Google Drive साक्ष्य वॉल्ट'
                : 'Google Drive Evidence Vault'
              : isHi
                ? 'सुरक्षा घटना या खतरे की रिपोर्ट करें'
                : 'Report a Safety Incident or Hazard'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {viewTab === 'drive'
              ? isHi
                ? 'घटना के दस्तावेज़, ऑडियो और साक्ष्य फ़ाइलें सीधे अपने Google Drive में सुरक्षित रखें।'
                : 'Securely store incident logs, audio recordings, and evidence files in your Google Drive.'
              : isHi
                ? 'छेड़छाड़, पीछा करने, खराब स्ट्रीट लाइट या संदिग्ध गतिविधि की गुमनाम या नाम सहित रिपोर्ट दर्ज करें।'
                : 'Log suspicious activity, eve-teasing, stalking, or poorly lit pathways. Receive a Case ID immediately and choose whether to remain anonymous.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <LanguageToggle />
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setViewTab('reports')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewTab === 'reports' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> {isHi ? 'शिकायत रिपोर्ट' : 'Incident Reports'}
            </button>
            <button
              type="button"
              onClick={() => setViewTab('drive')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewTab === 'drive' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" /> {isHi ? 'Drive वॉल्ट' : 'Google Drive Vault'}
            </button>
          </div>
        </div>
      </div>

      {/* India Legal Rights & ICC / Zero-FIR Advisory */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Scale className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-slate-600 leading-relaxed">
            <p className="font-semibold text-slate-950">
              {isHi
                ? 'भारतीय कानूनी सहायता: Zero FIR, कोलकाता पुलिस (लालबाजार / विधाननगर) व ICC (POSH)'
                : 'Know Your Rights: Zero FIR, Kolkata Police (Lalbazar / Bidhannagar) & Campus ICC'}
            </p>
            <p>
              {isHi
                ? 'आप घटना क्षेत्र की परवाह किए बिना कोलकाता या भारत के किसी भी थाने (जैसे लालबाजार महिला प्रकोष्ठ, पार्क स्ट्रीट, सॉल्ट लेक सेक्टर V, जादवपुर) में Zero FIR दर्ज करा सकती हैं। तत्काल पुलिस सहायता के लिए 100 / 112 और साइबर शिकायत के लिए 1930 डायल करें।'
                : 'File a Zero FIR at any police station across India regardless of jurisdiction — in Kolkata via Lalbazar Women Grievance Cell, Park Street PS, Salt Lake Electronics Complex PS, or Jadavpur PS. Dial 100 / 112 for urgent police dispatch or 1930 for cyber harassment.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="tel:100"
            className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap"
          >
            {isHi ? 'कोलकाता पुलिस 100' : 'Police Control: 100'}
          </a>
          <a
            href="tel:1930"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-xs font-semibold text-slate-900 whitespace-nowrap"
          >
            {isHi ? 'साइबर हेल्पलाइन 1930' : 'Cyber Helpline: 1930'}
          </a>
        </div>
      </div>

      {viewTab === 'drive' ? (
        <GoogleDriveVault incidents={incidents} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Submission Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-950">
                {isHi ? 'नई घटना रिपोर्ट' : 'New Incident Report'}
              </h2>
              <FileText className="w-4 h-4 text-slate-400" />
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {formError}
              </p>
            )}

            {createdCaseId && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 space-y-1">
                <p className="font-semibold">
                  {isHi ? 'रिपोर्ट सफलतापूर्वक दर्ज हो गई' : 'Incident Logged Successfully'}
                </p>
                <p>
                  {isHi ? 'ट्रैकिंग केस ID:' : 'Tracking Case ID:'}{' '}
                  <span className="font-mono font-bold tabular-nums">{createdCaseId}</span>
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'श्रेणी' : 'Category'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {CATEGORY_LABELS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {isHi ? c.hi : c.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'गंभीरता' : 'Severity'}
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'स्थान / सेक्टर' : 'Location / Sector'}
                </label>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {SECTOR_OPTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {isHi ? 'दिनांक व समय (IST)' : 'Date & Time (IST)'}
                </label>
                <input
                  type="datetime-local"
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="rounded border-slate-300 text-slate-950 focus:ring-slate-900"
              />
              {isHi
                ? 'गुमनाम रूप से दर्ज करें (मेरा नाम व संपर्क छिपाएँ)'
                : 'Submit anonymously (hide my name and contact details)'}
            </label>

            {!anonymous && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {isHi ? 'आपका नाम' : 'Your Name'}
                  </label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder={isHi ? 'वैकल्पिक पूरा नाम' : 'Optional full name'}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {isHi ? 'मोबाइल (+91) या ईमेल' : 'Mobile (+91) or Email'}
                  </label>
                  <input
                    type="text"
                    value={reporterContact}
                    onChange={(e) => setReporterContact(e.target.value)}
                    placeholder="+91 98XXX XXXXX"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'घटना का विवरण' : 'Incident Details'}
              </label>
              <textarea
                required
                minLength={12}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isHi
                    ? 'क्या हुआ, आस-पास का लैंडमार्क या वाहन नंबर आदि लिखें...'
                    : 'Describe what happened, landmark details, or vehicle/physical descriptions...'
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting
                ? isHi
                  ? 'सबमिट हो रहा है...'
                  : 'Submitting Report...'
                : isHi
                  ? 'घटना रिपोर्ट सबमिट करें'
                  : 'Submit Incident Report'}
            </button>
          </form>

          {/* Public Case Tracker & Safety Advisories */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isHi
                      ? 'Case ID (INC-2026-...) या सेक्टर खोजें'
                      : 'Search by Case ID (INC-2026-...) or sector'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                {['All', 'Pending', 'Investigating', 'Patrol Dispatched', 'Resolved'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      statusFilter === st
                        ? 'bg-white text-slate-950 shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {st === 'All' && isHi ? 'सभी' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {loading ? (
                <div className="p-6 space-y-4">
                  <div className="h-5 w-1/3 bg-slate-100 rounded" />
                  <div className="h-4 w-full bg-slate-100 rounded" />
                  <div className="h-4 w-2/3 bg-slate-100 rounded" />
                </div>
              ) : filteredIncidents.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900">
                    {isHi ? 'कोई मेल खाने वाली रिपोर्ट नहीं मिली' : 'No matching incident reports'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isHi
                      ? 'खोज फ़िल्टर साफ़ करें या बाईं ओर नई सुरक्षा रिपोर्ट दर्ज करें।'
                      : 'Clear your search filter or submit a new safety report on the left.'}
                  </p>
                </div>
              ) : (
                filteredIncidents.map((inc) => (
                  <article key={inc.id} className="p-5 sm:p-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-950">
                        <span className="font-mono tabular-nums mr-2">{inc.caseId}</span>
                        {inc.category}
                      </h3>
                      <span
                        className={`text-xs font-semibold ${
                          inc.status === 'Resolved'
                            ? 'text-emerald-700'
                            : inc.status === 'Patrol Dispatched'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {inc.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500">
                      {inc.sector} · {isHi ? 'गंभीरता' : 'Severity'}: {inc.severity} ·{' '}
                      {inc.reporterLabel} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatIstDateTime(inc.createdAt)}
                      </span>
                    </p>

                    <p className="text-sm text-slate-700 leading-relaxed">{inc.description}</p>

                    {inc.adminNote && (
                      <p className="text-xs text-slate-600 pt-1">
                        <span className="font-semibold text-slate-800">
                          {isHi ? 'डिस्पैच अपडेट:' : 'Dispatch Update:'}
                        </span>{' '}
                        {inc.adminNote}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
