import { Check, Copy, Download, X } from 'lucide-react';
import { useState } from 'react';
import { VANILLA_CSS_CODE, VANILLA_HTML_CODE, VANILLA_JS_CODE } from '../utils/vanillaExport';

interface CodeExportModalProps {
  open: boolean;
  onClose: () => void;
}

export function CodeExportModal({ open, onClose }: CodeExportModalProps) {
  const [activeTab, setActiveTab] = useState<'html' | 'css' | 'js'>('html');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const currentFile =
    activeTab === 'html'
      ? { name: 'index.html', code: VANILLA_HTML_CODE, mime: 'text/html' }
      : activeTab === 'css'
        ? { name: 'styles.css', code: VANILLA_CSS_CODE, mime: 'text/css' }
        : { name: 'app.js', code: VANILLA_JS_CODE, mime: 'application/javascript' };

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(currentFile.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  }

  function handleDownload() {
    const blob = new Blob([currentFile.code], { type: currentFile.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFile.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Separate HTML, CSS, and JavaScript Source Code"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              Separate HTML, CSS &amp; JavaScript Code
            </h2>
            <p className="text-xs text-slate-500">
              Standalone files ready to copy or download for college project documentation
            </p>
          </div>
          <button
            type="button"
            aria-label="Close code export dialog"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70">
            {(
              [
                ['html', 'index.html'],
                ['css', 'styles.css'],
                ['js', 'app.js'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  activeTab === key ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : `Copy ${currentFile.name}`}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="px-3.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download {currentFile.name}
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto p-6 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed">
          <code>{currentFile.code}</code>
        </pre>
      </div>
    </div>
  );
}
