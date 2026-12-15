import { Check, Copy, Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { MEDIA_ASSETS } from '../data/assets';
import { INDIAN_HELPLINES, LanguageToggle, useLanguage } from '../i18n/LanguageContext';

export function ContactView() {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);
  const [deskImgFailed, setDeskImgFailed] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function copyNumber(num: string) {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNumber(num);
      window.setTimeout(() => setCopiedNumber(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not send inquiry.' });
        return;
      }
      setStatusMsg({
        type: 'ok',
        text: isHi
          ? 'आपका संदेश कैंपस महिला सुरक्षा समिति (ICC) को भेज दिया गया है।'
          : 'Your message has been logged with the Campus Safety & ICC Committee.',
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error while sending message.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {isHi ? 'भारतीय हेल्पलाइन डायरेक्टरी व सुरक्षा कार्यालय' : 'Direct India Helplines & Safety Office'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {isHi ? 'आपातकालीन डायरेक्टरी व संपर्क डेस्क' : 'Emergency Directory & Contact Desk'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isHi
              ? '112, 1091, 181 और 1930 पर तुरंत कॉल करें या स्ट्रीट लाइट, एस्कॉर्ट व सुरक्षा सुझाव प्रशासन को भेजें।'
              : 'Call national emergency lines (112, 1091, 181, 1930) directly or send lighting repair requests, escort suggestions, and ICC inquiries.'}
          </p>
        </div>

        <LanguageToggle />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
            {!deskImgFailed ? (
              <img
                src={MEDIA_ASSETS.contactSafetyDesk}
                alt="Campus Student Safety and Wellness Center reception desk"
                referrerPolicy="no-referrer"
                onError={() => setDeskImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 bg-slate-900 text-slate-300 text-xs">
                Student Safety &amp; ICC Reception · Room 104
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />
            <p className="absolute bottom-3 left-4 right-4 text-xs text-slate-100 font-medium">
              {isHi
                ? 'कैंपस महिला सुरक्षा व ICC डेस्क · प्रशासनिक भवन कक्ष 104'
                : 'Campus Safety & ICC Desk · Administrative Wing Room 104'}
            </p>
          </div>

          <h2 className="text-lg font-semibold text-slate-950">
            {isHi ? '24/7 भारतीय हेल्पलाइन नंबर' : '24/7 Indian Helpline Numbers'}
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {INDIAN_HELPLINES.map((item) => (
              <div key={item.id} className="p-5 flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-950">
                    {isHi ? item.labelHi : item.labelEn}
                  </p>
                  <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{isHi ? item.locationHi : item.locationEn}</span>
                  </p>
                  <p className="text-base font-bold font-mono tabular-nums text-rose-700 pt-0.5">
                    {item.number}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`tel:${item.number.replace(/[^0-9+]/g, '')}`}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {isHi ? 'कॉल' : 'Call'}
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyNumber(item.number)}
                    className="px-3 py-2 rounded-xl border border-slate-300 hover:border-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedNumber === item.number ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> {isHi ? 'कॉपी' : 'Copied'}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> {isHi ? 'कॉपी' : 'Copy'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" />
              {isHi ? 'कैंपस महिला सुरक्षा प्रकोष्ठ व ICC (POSH)' : "Campus Women's Safety Cell & ICC"}
            </p>
            <p>
              {isHi
                ? 'वॉक-इन सहायता प्रतिदिन 08:00 से 22:00 IST तक प्रशासनिक भवन कक्ष 104 में उपलब्ध है; रात्रि गश्त व पिंक पुलिस बूथ 24 घंटे सक्रिय रहते हैं।'
                : 'Walk-in assistance available daily from 08:00 to 22:00 IST at Administrative Wing Room 104; night dispatch and Main Gate Pink Booth remain staffed 24 hours.'}
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                {isHi ? 'सुरक्षा सुझाव या शिकायत भेजें' : 'Send Safety Feedback or Inquiry'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isHi
                  ? 'संदेश सीधे एडमिन नियंत्रण कक्ष के इनबॉक्स में पहुँचते हैं।'
                  : 'Messages route directly to the Admin Control inbox.'}
              </p>
            </div>
            <Mail className="w-5 h-5 text-slate-400" />
          </div>

          {statusMsg && (
            <p
              role="status"
              className={`rounded-xl px-4 py-3 text-xs font-medium border ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {statusMsg.text}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'पूरा नाम' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isHi ? 'आपका नाम' : 'Your name'}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isHi ? 'ईमेल पता' : 'Email Address'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.ac.in"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {isHi ? 'विषय' : 'Subject'}
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={
                isHi
                  ? 'जैसे, गर्ल्स हॉस्टल मार्ग पर अतिरिक्त स्ट्रीट लाइट व गश्त का अनुरोध'
                  : 'e.g., Request extra Shakti patrol near south hostel path'
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {isHi ? 'संदेश' : 'Message'}
            </label>
            <textarea
              required
              minLength={8}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isHi ? 'अपना संदेश या सुरक्षा सुझाव लिखें...' : 'Write your message or safety suggestion...'
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {submitting
              ? isHi
                ? 'भेजा जा रहा है...'
                : 'Sending...'
              : isHi
                ? 'संदेश भेजें'
                : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}
