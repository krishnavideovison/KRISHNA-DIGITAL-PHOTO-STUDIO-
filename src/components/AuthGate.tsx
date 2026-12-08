import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ShieldCheck,
  LogOut,
  Copy,
  Check,
  Clock,
  Smartphone,
  UserCheck,
  Lock,
  LogIn,
  KeyRound,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../types';
import { PWAInstallButton } from './PWAComponents';

interface AuthGateProps {
  firebaseUser: User | null;
  authReady: boolean;
  isAuthorized: boolean;
  checkingAuthDoc: boolean;
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithCredentials: (username: string, password: string) => { ok: boolean; error?: string };
  onSignOut: () => Promise<void>;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  firebaseUser,
  authReady,
  isAuthorized,
  checkingAuthDoc,
  onSignInWithGoogle,
  onSignInWithCredentials,
  onSignOut,
}) => {
  const [loginMode, setLoginMode] = useState<'credentials' | 'google'>('credentials');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedUser = username.trim();
    const trimmedPass = password.trim();
    if (!trimmedUser || !trimmedPass) {
      setErrorMsg('કૃપા કરીને યુઝરનેમ અને પાસવર્ડ બંને દાખલ કરો.');
      return;
    }
    const res = onSignInWithCredentials(trimmedUser, trimmedPass);
    if (!res.ok) {
      setErrorMsg(res.error || 'ખોટું યુઝરનેમ અથવા પાસવર્ડ!');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('લોગિન વિન્ડો બંધ થઈ ગઈ હતી. કૃપા કરીને ફરી પ્રયાસ કરો.');
      } else {
        setErrorMsg('Gmail લોગિન કરવામાં સમસ્યા આવી. કૃપા કરીને ફરી પ્રયાસ કરો.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleCopyEmail = async () => {
    if (!firebaseUser?.email) return;
    try {
      await navigator.clipboard.writeText(firebaseUser.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!authReady || (firebaseUser && checkingAuthDoc)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-sm w-full text-center space-y-4">
          <img
            src="/pwa-192x192.png"
            alt="KDS INVOICE"
            className="w-16 h-16 rounded-2xl mx-auto shadow-sm"
            referrerPolicy="no-referrer"
          />
          <div className="space-y-1">
            <h1 className="text-lg font-extrabold text-indigo-950 tracking-tight">KDS INVOICE</h1>
            <p className="text-xs text-slate-500">પોર્ટલ અને એકાઉન્ટ ચકાસી રહ્યા છીએ...</p>
          </div>
          <div className="w-8 h-8 border-3 border-indigo-950 border-t-amber-500 rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  // Signed in with Google, but email not authorized yet in Firestore operators
  if (firebaseUser && !isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-sm space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-extrabold text-indigo-950">KDS INVOICE — એક્સેસ મંજૂરી બાકી</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              તમારું Gmail એકાઉન્ટ સફળતાપૂર્વક વેરિફાય થયું છે, પરંતુ હજુ સુધી એડમિન દ્વારા બિલિંગ પોર્ટલ એક્સેસ ચાલુ કરવામાં આવ્યો નથી.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <p className="text-[11px] font-semibold text-slate-500">લોગિન થયેલ Gmail ID</p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-indigo-950 truncate">{firebaseUser.email}</span>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'કોપી થયું' : 'કોપી'}</span>
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-600 bg-indigo-50/70 border border-indigo-100 rounded-xl p-3.5 leading-relaxed">
            પોર્ટલ એક્સેસ મેળવવા માટે દુકાનના એડમિન (<strong>{BOOTSTRAPPED_ADMIN_EMAIL}</strong>) ને તમારી ઉપરની Gmail ID મોકલી એડમિન પેનલમાંથી મંજૂરી ચાલુ કરવા જણાવો.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-950 hover:bg-indigo-900 text-white text-xs font-bold transition cursor-pointer"
            >
              બીજા Gmail થી લોગિન
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              લોગઆઉટ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-sm space-y-5">
        <div className="text-center space-y-2.5">
          <img
            src="/pwa-192x192.png"
            alt="KDS INVOICE App Icon"
            className="w-16 h-16 rounded-2xl mx-auto shadow-sm"
            referrerPolicy="no-referrer"
          />
          <div>
            <p className="text-xs font-extrabold text-amber-600 tracking-wide">KDS INVOICE</p>
            <h1 className="text-lg sm:text-xl font-extrabold text-indigo-950 leading-snug mt-0.5 text-balance">
              ક્રીષ્ના ડીઝીટલ ફોટો સ્ટુડીયો એન્ડ સી.એસ.સી. સેન્ટર
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              મુ. બેલ્યો ડચકા બસ સ્ટેન્ડ · તા: મેઘરજ · જી. અરવલ્લી
            </p>
          </div>
        </div>

        {/* Segmented Mode Switcher: Username/Password vs Gmail Cloud Sign-In */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setLoginMode('credentials');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-bold transition cursor-pointer ${
              loginMode === 'credentials'
                ? 'bg-white text-indigo-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            યુઝરનેમ &amp; પાસવર્ડ
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('google');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-bold transition cursor-pointer ${
              loginMode === 'google'
                ? 'bg-white text-indigo-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gmail ક્લાઉડ લોગિન
          </button>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
            {errorMsg}
          </div>
        )}

        {loginMode === 'credentials' ? (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                યુઝરનેમ (Username) અથવા Gmail ID
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-indigo-800 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="mukeshdamor અથવા example@gmail.com"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-indigo-700 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                પાસવર્ડ (Password)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="તમારો પાસવર્ડ દાખલ કરો"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:ring-2 focus:ring-indigo-700 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] bg-indigo-950 hover:bg-indigo-900 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>KDS INVOICE લોગિન કરો</span>
            </button>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 flex items-start gap-2">
              <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                એડમિન યુઝરનેમ અને પાસવર્ડ વડે લોગિન કરો. નવા ઓપરેટર બનાવવા કે પાસવર્ડ રિસેટ કરવા એડમિન પેનલમાં <strong>સિક્રેટ કોડ</strong> જરૂરી રહેશે.
              </p>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-bold text-indigo-950">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>લાઈવ Gmail ક્લાઉડ સિંક એક્સેસ</span>
              </div>
              <p className="leading-relaxed">
                તમારા બધા બિલ અને સેટિંગ્સ દરેક મોબાઈલ અને કમ્પ્યુટર પર લાઈવ સિંક રાખવા માટે તમારા અધિકૃત <strong>Google / Gmail ID</strong> વડે સાઇન ઇન કરો.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={signingIn}
              className="w-full min-h-[48px] bg-indigo-950 hover:bg-indigo-900 disabled:opacity-60 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition flex items-center justify-center gap-3 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
                />
              </svg>
              <span>{signingIn ? 'લોગિન થઈ રહ્યું છે...' : 'Gmail ID વડે લોગિન કરો'}</span>
            </button>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-col items-center gap-2.5 text-center">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Smartphone className="w-3.5 h-3.5 text-indigo-700" />
            <span>Android અને iPhone મોબાઈલ એપ તરીકે ઇન્સ્ટોલ કરો</span>
          </div>
          <div className="bg-indigo-950 rounded-xl p-1">
            <PWAInstallButton />
          </div>
        </div>
      </div>
    </div>
  );
};
