import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  KeyRound,
  RotateCcw,
  Save,
  Shield,
  Store,
  Table,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AuthorizedOperator,
  BOOTSTRAPPED_ADMIN_EMAIL,
  InvoiceBill,
  LocalCredentialOperator,
  PRIMARY_ADMIN_USERNAME,
  ShopSettings,
  USER_CREATION_SECRET_CODE,
} from '../types';
import {
  downloadFullJSONBackup,
  downloadGSheetTemplateFile,
  exportBillsToExcel,
  parseExcelOrCSVFile,
} from '../utils/excelBackup';
import { FIELD_LIMITS, isValidGmail, sanitizeShopSettings } from '../utils/validation';

interface AdminPanelProps {
  settings: ShopSettings;
  onSaveSettings: (next: ShopSettings) => Promise<void>;
  onResetSettings: () => void;
  isAdmin: boolean;
  authMode: 'google' | 'credentials';
  currentUserEmail: string;
  currentUserName: string;
  currentUserUid: string;
  // Firestore Gmail operators (active in Google Cloud mode)
  cloudOperators: AuthorizedOperator[];
  onAddCloudOperator: (data: {
    email: string;
    name: string;
    role: string;
    canGenerateBill: boolean;
    isAdmin: boolean;
  }) => Promise<void>;
  onToggleCloudOperatorAccess: (op: AuthorizedOperator) => Promise<void>;
  onDeleteCloudOperator: (op: AuthorizedOperator) => Promise<void>;
  // Local Username/Password operators (active for mukeshdamor + secret code 8756)
  localOperators: LocalCredentialOperator[];
  onAddLocalOperator: (op: LocalCredentialOperator) => void;
  onResetLocalOperatorPassword: (id: string, newPassword: string) => void;
  onToggleLocalOperatorAccess: (id: string) => void;
  onDeleteLocalOperator: (id: string) => void;
  // Bills & Backup
  bills: InvoiceBill[];
  onImportBills: (imported: Omit<InvoiceBill, 'createdAt' | 'updatedAt'>[]) => void;
  onRestoreBackup: (payload: {
    settings?: ShopSettings;
    bills: InvoiceBill[];
  }) => void;
  onConnectGoogleCloud?: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  settings,
  onSaveSettings,
  onResetSettings,
  isAdmin,
  authMode,
  currentUserEmail,
  currentUserName,
  currentUserUid,
  cloudOperators,
  onAddCloudOperator,
  onToggleCloudOperatorAccess,
  onDeleteCloudOperator,
  localOperators,
  onAddLocalOperator,
  onResetLocalOperatorPassword,
  onToggleLocalOperatorAccess,
  onDeleteLocalOperator,
  bills,
  onImportBills,
  onRestoreBackup,
  onConnectGoogleCloud,
  onToast,
}) => {
  const [formSettings, setFormSettings] = useState<ShopSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Add Username/Password Operator (Secret Code 8756)
  const [newCredName, setNewCredName] = useState('');
  const [newCredRole, setNewCredRole] = useState('');
  const [newCredUser, setNewCredUser] = useState('');
  const [newCredPass, setNewCredPass] = useState('');
  const [newCredSecret, setNewCredSecret] = useState('');
  const [newCredAccess, setNewCredAccess] = useState(true);

  // Password Reset (Secret Code 8756)
  const [resetUserId, setResetUserId] = useState(localOperators[0]?.id || '');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetSecret, setResetSecret] = useState('');

  // Cloud Gmail Operator form
  const [newGmailName, setNewGmailName] = useState('');
  const [newGmailRole, setNewGmailRole] = useState('');
  const [newGmailEmail, setNewGmailEmail] = useState('');
  const [newGmailAccess, setNewGmailAccess] = useState(true);
  const [newGmailAdmin, setNewGmailAdmin] = useState(false);
  const [addingCloudOp, setAddingCloudOp] = useState(false);

  useEffect(() => {
    setFormSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!localOperators.some((o) => o.id === resetUserId) && localOperators[0]) {
      setResetUserId(localOperators[0].id);
    }
  }, [localOperators, resetUserId]);

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      onToast('માત્ર એડમિન જ દુકાનની વિગતો બદલી શકે છે.', 'error');
      return;
    }
    setSavingSettings(true);
    try {
      await onSaveSettings(sanitizeShopSettings(formSettings));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleVisibilityChange = async (
    field: 'hidePortalHeader' | 'hidePortalFooter' | 'hideQuickServices',
    value: boolean
  ) => {
    const next = sanitizeShopSettings({ ...formSettings, [field]: value });
    setFormSettings(next);
    if (isAdmin) {
      await onSaveSettings(next);
    }
  };

  const handleCreateLocalOperator = () => {
    if (!isAdmin) {
      onToast('માત્ર એડમિન જ નવો યુઝર બનાવી શકે છે.', 'error');
      return;
    }
    if (newCredSecret.trim() !== USER_CREATION_SECRET_CODE) {
      onToast(
        `ખોટો સિક્રેટ કોડ! નવો યુઝર બનાવવા માટે સાચો સિક્રેટ કોડ (${USER_CREATION_SECRET_CODE}) નાખો.`,
        'error'
      );
      return;
    }
    const name = newCredName.trim();
    const username = newCredUser.trim().toLowerCase();
    const password = newCredPass.trim();
    if (!name || !username || !password) {
      onToast('યુઝરનું નામ, યુઝરનેમ/Gmail અને પાસવર્ડ ત્રણેય લખો!', 'error');
      return;
    }
    if (password.length < 4) {
      onToast('પાસવર્ડ ઓછામાં ઓછા 4 અક્ષરનો રાખો!', 'error');
      return;
    }
    if (localOperators.some((o) => o.username.toLowerCase() === username)) {
      onToast('આ યુઝરનેમ / Gmail પહેલેથી રજિસ્ટર થયેલ છે!', 'error');
      return;
    }

    onAddLocalOperator({
      id: `op_${Date.now()}`,
      name,
      role: newCredRole.trim() || 'ઓપરેટર',
      username,
      password,
      canGenerateBill: newCredAccess,
      isAdmin: false,
    });

    setNewCredName('');
    setNewCredRole('');
    setNewCredUser('');
    setNewCredPass('');
    setNewCredSecret('');
    setNewCredAccess(true);
  };

  const handleResetPassword = () => {
    if (!isAdmin) {
      onToast('માત્ર એડમિન જ પાસવર્ડ રિસેટ કરી શકે છે.', 'error');
      return;
    }
    if (resetSecret.trim() !== USER_CREATION_SECRET_CODE) {
      onToast(
        `પાસવર્ડ રિસેટ કરવા માટે સાચો સિક્રેટ કોડ (${USER_CREATION_SECRET_CODE}) નાખો!`,
        'error'
      );
      return;
    }
    if (!resetNewPass.trim() || resetNewPass.trim().length < 4) {
      onToast('કૃપા કરીને ઓછામાં ઓછા 4 અક્ષરનો નવો પાસવર્ડ લખો!', 'error');
      return;
    }
    if (!resetUserId) return;
    onResetLocalOperatorPassword(resetUserId, resetNewPass.trim());
    setResetNewPass('');
    setResetSecret('');
  };

  const handleCreateCloudOperator = async () => {
    if (!isAdmin) {
      onToast('માત્ર એડમિન જ Gmail ઓપરેટર ઉમેરી શકે છે.', 'error');
      return;
    }
    const name = newGmailName.trim();
    const email = newGmailEmail.trim().toLowerCase();
    const role = newGmailRole.trim() || 'ઓપરેટર';
    if (!name || !isValidGmail(email)) {
      onToast('કૃપા કરીને સાચું નામ અને માન્ય @gmail.com એડ્રેસ લખો!', 'error');
      return;
    }
    setAddingCloudOp(true);
    try {
      await onAddCloudOperator({
        email,
        name,
        role,
        canGenerateBill: newGmailAccess,
        isAdmin: newGmailAdmin,
      });
      setNewGmailName('');
      setNewGmailRole('');
      setNewGmailEmail('');
      setNewGmailAccess(true);
      setNewGmailAdmin(false);
    } finally {
      setAddingCloudOp(false);
    }
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseExcelOrCSVFile(
        file,
        currentUserEmail,
        currentUserName,
        currentUserUid,
        bills.length
      );
      if (!parsed.length) {
        onToast('ફાઈલમાં કોઈ માન્ય બિલ મળ્યા નથી!', 'error');
        return;
      }
      onImportBills(parsed);
    } catch (err) {
      console.error(err);
      onToast('Excel/CSV ફાઈલ વાંચવામાં ભૂલ આવી!', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleRestoreJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.bills || !Array.isArray(parsed.bills)) {
        throw new Error('Invalid JSON backup');
      }
      onRestoreBackup({
        settings: parsed.settings,
        bills: parsed.bills,
      });
    } catch {
      onToast('અમાન્ય બેકઅપ ફાઈલ! સાચી JSON ફાઈલ પસંદ કરો.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
      {/* Left 7 Cols: Shop & Invoice Settings */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-indigo-950 flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-600" />
              <span>એડમિન પેનલ — બિલનું લખાણ મોડિફાય કરો</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              અહીં કરેલા ફેરફાર તરત જ બિલમાં અપડેટ થઈ જશે
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={onResetSettings}
              className="text-xs text-red-600 hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ડિફોલ્ટ લખાણ</span>
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleSettingsSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              દુકાન / સેન્ટરનું નામ
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.shopNameMax}
              disabled={!isAdmin}
              value={formSettings.shopName}
              onChange={(e) =>
                setFormSettings((p) => ({ ...p, shopName: e.target.value }))
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold disabled:bg-slate-50 focus:ring-2 focus:ring-indigo-700 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              દુકાનનું સરનામું
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.addressMax}
              disabled={!isAdmin}
              value={formSettings.address}
              onChange={(e) =>
                setFormSettings((p) => ({ ...p, address: e.target.value }))
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50 focus:ring-2 focus:ring-indigo-700 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                મોબાઈલ નં. ૧ (Jitendrabhai)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.mobileMax}
                disabled={!isAdmin}
                value={formSettings.mobile1}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, mobile1: e.target.value }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums disabled:bg-slate-50 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                મોબાઈલ નં. ૨ (Mukeshbhai)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.mobileMax}
                disabled={!isAdmin}
                value={formSettings.mobile2}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, mobile2: e.target.value }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums disabled:bg-slate-50 outline-none"
              />
            </div>
          </div>

          {/* Bank Details */}
          <div className="bg-indigo-50/60 p-4 rounded-xl border border-indigo-200 space-y-3">
            <h3 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-amber-600" />
              <span>માલિકના બેંક ખાતાની વિગત</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  માલિકનું નામ (Account Holder)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.bankHolderNameMax}
                  disabled={!isAdmin}
                  value={formSettings.bankHolderName}
                  onChange={(e) =>
                    setFormSettings((p) => ({ ...p, bankHolderName: e.target.value }))
                  }
                  placeholder="દા.ત. મુકેશભાઈ ડામોર"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  બેંકનું નામ
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.bankNameMax}
                  disabled={!isAdmin}
                  value={formSettings.bankName}
                  onChange={(e) =>
                    setFormSettings((p) => ({ ...p, bankName: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  ખાતા નંબર (A/C No)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.bankAcMax}
                  disabled={!isAdmin}
                  value={formSettings.bankAc}
                  onChange={(e) =>
                    setFormSettings((p) => ({ ...p, bankAc: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  IFSC Code
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.bankIfscMax}
                  disabled={!isAdmin}
                  value={formSettings.bankIfsc}
                  onChange={(e) =>
                    setFormSettings((p) => ({ ...p, bankIfsc: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-bold uppercase outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                સેવાઓનું ડિસ્ક્રિપ્શન — લાઈન ૧ (ફોટોગ્રાફી &amp; સ્ટુડિયો)
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.desc1Max}
                disabled={!isAdmin}
                value={formSettings.desc1}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, desc1: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                સેવાઓનું ડિસ્ક્રિપ્શન — લાઈન ૨ (ઓનલાઇન/ઓફલાઇન &amp; CSC)
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.desc2Max}
                disabled={!isAdmin}
                value={formSettings.desc2}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, desc2: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                સેવાઓનું ડિસ્ક્રિપ્શન — લાઈન ૩ (ભાડે મળતી વસ્તુઓ)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.desc3Max}
                disabled={!isAdmin}
                value={formSettings.desc3}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, desc3: e.target.value }))
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                બિલના નીચેના નિયમો અને શરતો (Terms)
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.footerTermsMax}
                disabled={!isAdmin}
                value={formSettings.footerTerms}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, footerTerms: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed outline-none"
              />
            </div>
          </div>

          {isAdmin && (
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full min-h-[46px] bg-indigo-950 hover:bg-indigo-900 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              <span>{savingSettings ? 'સેવ થઈ રહ્યું છે...' : 'બધા ફેરફારો સેવ કરો'}</span>
            </button>
          )}
        </form>

        {/* Display Controls */}
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-indigo-950">
            પોર્ટલ ડિસ્પ્લે કંટ્રોલ (હેડર, ફૂટર &amp; ઝડપી સેવા)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between bg-slate-50 border border-slate-200 p-3.5 rounded-xl cursor-pointer hover:bg-slate-100 transition">
              <div>
                <p className="text-xs font-bold text-slate-800">પોર્ટલનું ઉપરનું હેડર છુપાવો</p>
                <p className="text-[11px] text-slate-500">ફક્ત બિલ અને ફોર્મ જ દેખાશે</p>
              </div>
              <input
                type="checkbox"
                checked={formSettings.hidePortalHeader}
                onChange={(e) =>
                  void handleVisibilityChange('hidePortalHeader', e.target.checked)
                }
                className="w-4 h-4 accent-indigo-950 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between bg-slate-50 border border-slate-200 p-3.5 rounded-xl cursor-pointer hover:bg-slate-100 transition">
              <div>
                <p className="text-xs font-bold text-slate-800">પોર્ટલનું નીચેનું ફૂટર છુપાવો</p>
                <p className="text-[11px] text-slate-500">નીચેની કોપીરાઈટ પટ્ટી છુપાવો</p>
              </div>
              <input
                type="checkbox"
                checked={formSettings.hidePortalFooter}
                onChange={(e) =>
                  void handleVisibilityChange('hidePortalFooter', e.target.checked)
                }
                className="w-4 h-4 accent-indigo-950 rounded cursor-pointer"
              />
            </label>
            <label className="sm:col-span-2 flex items-center justify-between bg-slate-50 border border-slate-200 p-3.5 rounded-xl cursor-pointer hover:bg-slate-100 transition">
              <div>
                <p className="text-xs font-bold text-slate-800">
                  ઝડપી સેવા ઉમેરો (ટેપ કરો) છુપાવો
                </p>
                <p className="text-[11px] text-slate-500">
                  બિલ ફોર્મમાંથી ઝડપી સેવાના બટન હાઇડ / અનહાઇડ કરો
                </p>
              </div>
              <input
                type="checkbox"
                checked={formSettings.hideQuickServices}
                onChange={(e) =>
                  void handleVisibilityChange('hideQuickServices', e.target.checked)
                }
                className="w-4 h-4 accent-indigo-950 rounded cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Right 5 Cols: Users/Operators, Gmail Cloud Access & Backups */}
      <div className="lg:col-span-5 space-y-6">
        {/* Card 1: Username/Password Operators with Secret Code (8756) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-indigo-950 flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600" />
              <span>યુઝર લોગિન, સિક્રેટ કોડ &amp; પાસવર્ડ રિસેટ</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-1">
              નવો યુઝર બનાવવા કે પાસવર્ડ રિસેટ કરવા એડમિન સિક્રેટ કોડ ફરજિયાત છે.
            </p>
          </div>

          {isAdmin && (
            <>
              <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newCredName}
                    onChange={(e) => setNewCredName(e.target.value)}
                    placeholder="યુઝરનું પૂરું નામ..."
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
                  />
                  <input
                    type="text"
                    value={newCredRole}
                    onChange={(e) => setNewCredRole(e.target.value)}
                    placeholder="હોદ્દો (દા.ત. ઓપરેટર)"
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newCredUser}
                    onChange={(e) => setNewCredUser(e.target.value)}
                    placeholder="યુઝરનેમ અથવા Gmail ID"
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
                  />
                  <input
                    type="text"
                    value={newCredPass}
                    onChange={(e) => setNewCredPass(e.target.value)}
                    placeholder="નવો પાસવર્ડ સેટ કરો"
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-amber-600 absolute left-3 top-3" />
                    <input
                      type="password"
                      value={newCredSecret}
                      onChange={(e) => setNewCredSecret(e.target.value)}
                      placeholder="સિક્રેટ કોડ નાખો *"
                      className="w-full min-h-[40px] pl-8 pr-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50/70 text-xs font-bold outline-none"
                    />
                  </div>
                  <label className="flex items-center gap-2 min-h-[40px] bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCredAccess}
                      onChange={(e) => setNewCredAccess(e.target.checked)}
                      className="w-4 h-4 accent-indigo-950"
                    />
                    <span>બિલ એક્સેસ આપો</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleCreateLocalOperator}
                  className="w-full min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>સિક્રેટ કોડ ચકાસી નવો યુઝર બનાવો</span>
                </button>
              </div>

              {/* Password Reset Box */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2.5">
                <h3 className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-700" />
                  <span>પાસવર્ડ રિસેટ કરો (Reset Password)</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={resetUserId}
                    onChange={(e) => setResetUserId(e.target.value)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold outline-none"
                  >
                    {localOperators.map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.name} ({op.username})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    placeholder="નવો પાસવર્ડ..."
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none"
                  />
                  <input
                    type="password"
                    value={resetSecret}
                    onChange={(e) => setResetSecret(e.target.value)}
                    placeholder="સિક્રેટ કોડ"
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleResetPassword}
                  className="w-full min-h-[40px] bg-indigo-950 hover:bg-indigo-900 text-white font-bold py-1.5 px-3 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-amber-300" />
                  <span>પાસવર્ડ રિસેટ / અપડેટ કરો</span>
                </button>
              </div>
            </>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {localOperators.map((op) => {
              const isPrimaryAdmin = op.username === PRIMARY_ADMIN_USERNAME;
              return (
                <div
                  key={op.id}
                  className="bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {op.name}{' '}
                        <span className="text-[11px] font-semibold text-indigo-800">
                          · {op.role}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                        ID: <strong>{op.username}</strong>
                      </p>
                    </div>
                    {isAdmin && !isPrimaryAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteLocalOperator(op.id)}
                        className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                        title="દૂર કરો"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    {isPrimaryAdmin && (
                      <span className="text-[11px] font-bold text-amber-800">મુખ્ય એડમિન</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80">
                    <span
                      className={`text-[11px] font-semibold ${
                        op.canGenerateBill ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {op.canGenerateBill
                        ? 'બિલ જનરેટ એક્સેસ: ચાલુ'
                        : 'બિલ જનરેટ એક્સેસ: બંધ'}
                    </span>
                    {isAdmin && !isPrimaryAdmin && (
                      <button
                        type="button"
                        onClick={() => onToggleLocalOperatorAccess(op.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          op.canGenerateBill
                            ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {op.canGenerateBill ? 'એક્સેસ બંધ કરો' : 'એક્સેસ ચાલુ કરો'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Card 2: Gmail Cloud Operators (Firebase Firestore) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-indigo-950 flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-600" />
              <span>Gmail ક્લાઉડ એક્સેસ (Firebase Sync)</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-1">
              અહીં ઉમેરેલા <strong>@gmail.com</strong> એકાઉન્ટ Google Sign-In દ્વારા લાઈવ ક્લાઉડ બિલિંગ એક્સેસ કરી શકશે.
            </p>
          </div>

          {authMode !== 'google' ? (
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-2.5 text-xs text-slate-700">
              <p className="leading-relaxed">
                તમે અત્યારે લોકલ યુઝરનેમ મોડમાં છો. લાઈવ Gmail ક્લાઉડ ઓપરેટર મેનેજ કરવા અને બધા મોબાઈલ પર ઓટો-સિંક ચાલુ કરવા Google વડે સાઇન ઇન કરો.
              </p>
              {onConnectGoogleCloud && (
                <button
                  type="button"
                  onClick={() => void onConnectGoogleCloud()}
                  className="w-full min-h-[42px] bg-indigo-950 hover:bg-indigo-900 text-white font-bold rounded-xl px-4 py-2 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4 text-amber-400" />
                  <span>Gmail ક્લાઉડ સિંક જોડો</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {isAdmin && (
                <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newGmailName}
                      onChange={(e) => setNewGmailName(e.target.value)}
                      placeholder="ઓપરેટરનું નામ..."
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
                    />
                    <input
                      type="text"
                      value={newGmailRole}
                      onChange={(e) => setNewGmailRole(e.target.value)}
                      placeholder="હોદ્દો (ઓપરેટર)"
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs outline-none"
                    />
                  </div>
                  <input
                    type="email"
                    value={newGmailEmail}
                    onChange={(e) => setNewGmailEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold outline-none"
                  />
                  <div className="flex flex-wrap gap-3 pt-1">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newGmailAccess}
                        onChange={(e) => setNewGmailAccess(e.target.checked)}
                        className="w-4 h-4 accent-indigo-950"
                      />
                      <span>બિલ એક્સેસ</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newGmailAdmin}
                        onChange={(e) => setNewGmailAdmin(e.target.checked)}
                        className="w-4 h-4 accent-indigo-950"
                      />
                      <span>એડમિન હક</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={addingCloudOp}
                    onClick={() => void handleCreateCloudOperator()}
                    className="w-full min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-2 px-3 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{addingCloudOp ? 'ઉમેરી રહ્યા છીએ...' : 'Gmail ઓપરેટર ઉમેરો'}</span>
                  </button>
                </div>
              )}

              <div className="space-y-2 max-h-56 overflow-y-auto">
                <div className="bg-amber-50/70 border border-amber-200 p-3 rounded-xl text-xs flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">મુખ્ય માલિક (Bootstrapped Admin)</p>
                    <p className="text-[11px] text-slate-600">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800">હંમેશા સક્રિય</span>
                </div>
                {cloudOperators.map((op) => (
                  <div
                    key={op.id}
                    className="bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">
                          {op.name}{' '}
                          <span className="text-[11px] text-indigo-800">· {op.role}</span>
                        </p>
                        <p className="text-[11px] text-slate-600">{op.email}</p>
                      </div>
                      {isAdmin && op.email !== BOOTSTRAPPED_ADMIN_EMAIL && (
                        <button
                          type="button"
                          onClick={() => void onDeleteCloudOperator(op)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80">
                      <span
                        className={`text-[11px] font-semibold ${
                          op.canGenerateBill ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {op.canGenerateBill ? 'બિલ એક્સેસ: ચાલુ' : 'બિલ એક્સેસ: બંધ'}
                      </span>
                      {isAdmin && op.email !== BOOTSTRAPPED_ADMIN_EMAIL && (
                        <button
                          type="button"
                          onClick={() => void onToggleCloudOperatorAccess(op)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-900 hover:bg-indigo-100 cursor-pointer"
                        >
                          {op.canGenerateBill ? 'બંધ કરો' : 'ચાલુ કરો'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Card 3: Google Sheet / Excel & JSON Backup */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-bold text-indigo-950 flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <span>ગુગલ શીટ (Excel) &amp; ડેટા બેકઅપ</span>
          </h2>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-emerald-950">
              ૧. ગુગલ શીટ / એક્સેલ બેકઅપ અને ઇમ્પોર્ટ (.xlsx)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  exportBillsToExcel(bills, currentUserEmail);
                  onToast('Excel ફાઈલ ડાઉનલોડ થઈ ગઈ!', 'success');
                }}
                className="min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>બધા બિલ Excel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadGSheetTemplateFile();
                  onToast('નમૂના ટેમ્પલેટ ડાઉનલોડ થયું!', 'success');
                }}
                className="min-h-[42px] bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-300 font-bold py-2 px-3 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Table className="w-4 h-4" />
                <span>ખાલી ટેમ્પલેટ</span>
              </button>
            </div>
            <label className="w-full min-h-[42px] bg-indigo-950 hover:bg-indigo-900 text-white font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4 text-amber-300" />
              <span>Excel / CSV (.xlsx / .csv) અપલોડ કરો</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => void handleImportExcel(e)}
                className="hidden"
              />
            </label>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-800">
              ૨. લાઈવ Google Sheet Apps Script URL (વૈકલ્પિક)
            </p>
            <div className="flex gap-2">
              <input
                type="url"
                maxLength={FIELD_LIMITS.gsheetUrlMax}
                disabled={!isAdmin}
                value={formSettings.gsheetUrl}
                onChange={(e) =>
                  setFormSettings((p) => ({ ...p, gsheetUrl: e.target.value }))
                }
                placeholder="https://script.google.com/macros/s/..."
                className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs outline-none"
              />
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => void onSaveSettings(sanitizeShopSettings(formSettings))}
                  className="min-h-[40px] bg-indigo-950 hover:bg-indigo-900 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                >
                  સેવ
                </button>
              )}
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-amber-950">
              ૩. સંપૂર્ણ પોર્ટલ બેકઅપ અને રિસ્ટોર (JSON)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadFullJSONBackup(formSettings, cloudOperators, bills);
                  onToast('સંપૂર્ણ JSON બેકઅપ ડાઉનલોડ થઈ ગયું!', 'success');
                }}
                className="min-h-[42px] bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-3 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>બેકઅપ ડાઉનલોડ</span>
              </button>
              <label className="min-h-[42px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-indigo-800" />
                <span>બેકઅપ રિસ્ટોર</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => void handleRestoreJSON(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
