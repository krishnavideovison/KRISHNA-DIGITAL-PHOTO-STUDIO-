import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-indigo-950 px-3 py-2 text-xs font-bold shadow-sm transition whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        title="મોબાઈલ એપ તરીકે ઇન્સ્ટોલ કરો"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'એપ ઇન્સ્ટોલ' : 'KDS INVOICE એપ ઇન્સ્ટોલ કરો'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white px-3 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        title="મોબાઈલ એપ ઇન્સ્ટોલેશન માહિતી"
      >
        <Smartphone className="w-4 h-4 text-amber-300 shrink-0" />
        <span>{compact ? 'મોબાઈલ એપ' : 'મોબાઈલ એપ ઇન્સ્ટોલ'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 no-print">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 text-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <img src="/pwa-192x192.png" alt="KDS INVOICE Icon" className="w-10 h-10 rounded-xl" referrerPolicy="no-referrer" />
                <div>
                  <h3 className="text-base font-bold text-indigo-950">KDS INVOICE મોબાઈલ એપ</h3>
                  <p className="text-xs text-slate-500">હોમ સ્ક્રીન પર એપ ઇન્સ્ટોલ કરો</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5 mb-5">
                <li>Safari બ્રાઉઝરમાં નીચે <strong>Share</strong> બટન પર ટેપ કરો.</li>
                <li>નીચે સ્ક્રોલ કરીને <strong>Add to Home Screen</strong> પસંદ કરો.</li>
                <li>ઉપર જમણી બાજુ <strong>Add</strong> પર ક્લિક કરો — KDS INVOICE એપ રેડી!</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5 mb-5">
                <li>Chrome બ્રાઉઝરના મેનૂ (<strong>⋮</strong>) પર ક્લિક કરો.</li>
                <li><strong>Install app</strong> અથવા <strong>Add to Home screen</strong> પસંદ કરો.</li>
                <li>આ એપ તમારા ફોનમાં <strong>KDS INVOICE</strong> નામે ઓફલાઇન સપોર્ટ સાથે સેવ થઈ જશે.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-indigo-950 hover:bg-indigo-900 text-white py-2.5 text-sm font-bold transition cursor-pointer"
            >
              સમજાઈ ગયું (Close)
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg no-print">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>ઓફલાઇન મોડ — ઇન્ટરનેટ આવતા જ ડેટા સિંક થશે</span>
    </div>
  );
};
