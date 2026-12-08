import React, { useRef, useState } from 'react';
import {
  FileDown,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
} from 'lucide-react';
import { LineItem, ShopSettings } from '../types';
import { formatDisplayDate, formatMoney } from '../utils/invoiceUtils';
import { downloadInvoiceAsPDF } from '../utils/pdfExport';
import { InvoicePreview } from './InvoicePreview';

export interface BillDraft {
  editingId: string | null;
  billNo: string;
  date: string;
  custName: string;
  custMobile: string;
  custAddress: string;
  eventType: string;
  notes: string;
  paymentMode: string;
  discount: number;
  advance: number;
  items: LineItem[];
}

interface BillCreatorProps {
  draft: BillDraft;
  onChangeDraft: React.Dispatch<React.SetStateAction<BillDraft>>;
  onResetForm: () => void;
  onSaveBill: () => Promise<void>;
  settings: ShopSettings;
  operatorLabel: string;
  saving: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  mobileSubView: 'form' | 'preview';
  onChangeMobileSubView: (view: 'form' | 'preview') => void;
  onToggleQuickServices: (hide: boolean) => void;
}

const QUICK_SERVICES = [
  { desc: 'લગ્ન પ્રસંગ ફોટો-વિડિયોગ્રાફી', qty: 1, rate: 15000 },
  { desc: 'પાસપોર્ટ સાઈઝ ફોટો (૧૨ નંગ)', qty: 1, rate: 100 },
  { desc: 'પાનકાર્ડ / CSC ઓનલાઈન કામ', qty: 1, rate: 250 },
  { desc: '૭/૧૨ ઉતારા / આવક-જાતિ દાખલો', qty: 1, rate: 100 },
  { desc: 'કેમેરા / પ્રોજેક્ટર ભાડે (૧ દિવસ)', qty: 1, rate: 1500 },
];

export const BillCreator: React.FC<BillCreatorProps> = ({
  draft,
  onChangeDraft,
  onResetForm,
  onSaveBill,
  settings,
  operatorLabel,
  saving,
  onToast,
  mobileSubView,
  onChangeMobileSubView,
  onToggleQuickServices,
}) => {
  const captureRef = useRef<HTMLDivElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const subtotal = draft.items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.rate) || 0),
    0
  );
  const grandTotal = Math.max(0, subtotal - (Number(draft.discount) || 0));
  const balanceDue = Math.max(0, grandTotal - (Number(draft.advance) || 0));

  const addLineItem = () => {
    onChangeDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: `item_${Date.now()}_${prev.items.length}`, desc: '', qty: 1, rate: 0 },
      ],
    }));
  };

  const quickAddService = (svc: { desc: string; qty: number; rate: number }) => {
    onChangeDraft((prev) => {
      const first = prev.items[0];
      if (
        prev.items.length === 1 &&
        !first.desc.trim() &&
        (Number(first.rate) || 0) === 0
      ) {
        return {
          ...prev,
          items: [{ id: first.id, desc: svc.desc, qty: svc.qty, rate: svc.rate }],
        };
      }
      if (prev.items.length >= 50) {
        onToast('વધુમાં વધુ ૫૦ લાઈન ઉમેરી શકાય છે', 'error');
        return prev;
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          { id: `item_${Date.now()}`, desc: svc.desc, qty: svc.qty, rate: svc.rate },
        ],
      };
    });
    onToast(`"${svc.desc}" ઉમેરાયું`, 'success');
  };

  const updateLineItem = (
    idx: number,
    field: 'desc' | 'qty' | 'rate',
    value: string
  ) => {
    onChangeDraft((prev) => {
      const next = [...prev.items];
      const current = next[idx];
      if (!current) return prev;
      if (field === 'desc') {
        next[idx] = { ...current, desc: value };
      } else {
        next[idx] = { ...current, [field]: Math.max(0, parseFloat(value) || 0) };
      }
      return { ...prev, items: next };
    });
  };

  const removeLineItem = (idx: number) => {
    onChangeDraft((prev) => {
      if (prev.items.length <= 1) {
        return {
          ...prev,
          items: [{ id: `item_${Date.now()}`, desc: '', qty: 1, rate: 0 }],
        };
      }
      return {
        ...prev,
        items: prev.items.filter((_, i) => i !== idx),
      };
    });
  };

  const handleDownloadPDF = async () => {
    if (!captureRef.current) return;
    setExportingPdf(true);
    onToast('A4 PDF ફાઈલ તૈયાર થઈ રહી છે...', 'info');
    try {
      await downloadInvoiceAsPDF(captureRef.current, draft.billNo, draft.custName);
      onToast('A4 PDF સફળતાપૂર્વક ડાઉનલોડ થઈ ગઈ!', 'success');
    } catch (err) {
      console.error('PDF generation failed:', err);
      onToast('PDF ડાઉનલોડમાં ભૂલ આવી, Print વિકલ્પ વાપરો.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleShareSummary = async () => {
    const itemsText = draft.items
      .filter((i) => i.desc.trim() || i.rate > 0)
      .map((i, idx) => `${idx + 1}. ${i.desc} (${i.qty} x ₹${formatMoney(i.rate)}) = ₹${formatMoney(i.qty * i.rate)}`)
      .join('\n');

    const text = [
      `*${settings.shopName}*`,
      `બિલ નં: ${draft.billNo} | તારીખ: ${formatDisplayDate(draft.date)}`,
      `ગ્રાહક: ${draft.custName || '-'}`,
      itemsText ? `\nવિગત:\n${itemsText}` : '',
      `\nકુલ રકમ: ₹${formatMoney(grandTotal)}`,
      `જમા: ₹${formatMoney(draft.advance)} | બાકી: ₹${formatMoney(balanceDue)}`,
      `\nઆભાર! — KDS INVOICE`,
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.share) {
      try {
        await navigator.share({
          title: `KDS INVOICE - ${draft.billNo}`,
          text,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      onToast('બિલની વિગત કોપી થઈ ગઈ — WhatsApp માં પેસ્ટ કરો!', 'success');
    } catch {
      onToast('શેર કરવામાં સમસ્યા આવી', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Mobile Sub-View Switcher (Form vs Live A4 Bill Preview) */}
      <div className="lg:hidden flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl no-print">
        <button
          type="button"
          onClick={() => onChangeMobileSubView('form')}
          className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileSubView === 'form'
              ? 'bg-white text-indigo-950 shadow-sm'
              : 'text-slate-600'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          બિલ ફોર્મ ભરો
        </button>
        <button
          type="button"
          onClick={() => onChangeMobileSubView('preview')}
          className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileSubView === 'preview'
              ? 'bg-white text-indigo-950 shadow-sm'
              : 'text-slate-600'
          }`}
        >
          <Eye className="w-4 h-4" />
          લાઈવ બિલ પ્રિવ્યુ (A4)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Data Entry Form */}
        <div
          className={`lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 no-print ${
            mobileSubView === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-indigo-950">
                {draft.editingId ? 'બિલ એડિટ કરો' : 'બિલની વિગત ભરો'}
              </h2>
              <p className="text-xs text-slate-500">
                વિગત લખતા જ લાઈવ A4 બિલ તૈયાર થશે
              </p>
            </div>
            <button
              type="button"
              onClick={onResetForm}
              className="min-h-[40px] text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              નવું બિલ
            </button>
          </div>

          {draft.editingId && (
            <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between">
              <span>
                તમે જૂનું બિલ <strong className="tabular-nums">#{draft.billNo}</strong> એડિટ કરી રહ્યા છો.
              </span>
              <button
                type="button"
                onClick={onResetForm}
                className="underline font-bold ml-2 cursor-pointer"
              >
                રદ કરો
              </button>
            </div>
          )}

          {/* Meta Grid */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                બિલ નંબર (Bill No)
              </label>
              <input
                type="text"
                maxLength={40}
                value={draft.billNo}
                onChange={(e) =>
                  onChangeDraft((p) => ({ ...p, billNo: e.target.value }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-indigo-950 bg-slate-50 tabular-nums focus:ring-2 focus:ring-indigo-700 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                તારીખ (Date)
              </label>
              <input
                type="date"
                value={draft.date}
                onChange={(e) =>
                  onChangeDraft((p) => ({ ...p, date: e.target.value }))
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white tabular-nums focus:ring-2 focus:ring-indigo-700 outline-none"
              />
            </div>
          </div>

          {/* Customer Information (Clean whitespace & hairline separation) */}
          <div className="space-y-3 mb-5 pb-5 border-b border-slate-100">
            <h3 className="text-xs font-bold text-indigo-950">ગ્રાહકની માહિતી</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ગ્રાહકનું પૂરું નામ *
              </label>
              <input
                type="text"
                maxLength={120}
                value={draft.custName}
                onChange={(e) =>
                  onChangeDraft((p) => ({ ...p, custName: e.target.value }))
                }
                placeholder="દા.ત. પટેલ રમેશભાઈ"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-700 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  મોબાઈલ નંબર
                </label>
                <input
                  type="tel"
                  maxLength={25}
                  value={draft.custMobile}
                  onChange={(e) =>
                    onChangeDraft((p) => ({ ...p, custMobile: e.target.value }))
                  }
                  placeholder="98765 XXXXX"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm tabular-nums focus:ring-2 focus:ring-indigo-700 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ગામ / સરનામું
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={draft.custAddress}
                  onChange={(e) =>
                    onChangeDraft((p) => ({ ...p, custAddress: e.target.value }))
                  }
                  placeholder="દા.ત. મેઘરજ"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-700 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  પ્રસંગ / કામનો પ્રકાર
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.eventType}
                  onChange={(e) =>
                    onChangeDraft((p) => ({ ...p, eventType: e.target.value }))
                  }
                  placeholder="લગ્ન પ્રસંગ / CSC કામ / ભાડે"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-700 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  બિલ બનાવનાર ઓપરેટર
                </label>
                <input
                  type="text"
                  readOnly
                  value={operatorLabel}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-indigo-950 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                નોંધ / રિમાર્ક્સ (Notes)
              </label>
              <input
                type="text"
                maxLength={500}
                value={draft.notes}
                onChange={(e) =>
                  onChangeDraft((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="દા.ત. આલ્બમ ડિલિવરી તારીખ અથવા ખાસ સૂચના..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-700 outline-none"
              />
            </div>
          </div>

          {/* Quick Add Presets (Hide / Unhide Toggle) */}
          <div className="mb-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[11px] font-bold text-slate-500">
                ઝડપી સેવા ઉમેરો (ટેપ કરો):
              </p>
              <button
                type="button"
                onClick={() => onToggleQuickServices(!settings.hideQuickServices)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-indigo-950 transition cursor-pointer"
                title={
                  settings.hideQuickServices
                    ? 'ઝડપી સેવા બતાવો'
                    : 'ઝડપી સેવા છુપાવો'
                }
              >
                {settings.hideQuickServices ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                    <span>બતાવો (Unhide)</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    <span>છુપાવો (Hide)</span>
                  </>
                )}
              </button>
            </div>
            {!settings.hideQuickServices && (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SERVICES.map((svc) => (
                  <button
                    key={svc.desc}
                    type="button"
                    onClick={() => quickAddService(svc)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                  >
                    + {svc.desc}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dynamic Line Items */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-indigo-950">કામ / સેવાની વિગતો</h3>
              <button
                type="button"
                onClick={addLineItem}
                className="min-h-[40px] text-xs bg-indigo-950 hover:bg-indigo-900 text-white px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                નવી લાઈન
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {draft.items.map((item, idx) => {
                const lineTotal = (Number(item.qty) || 0) * (Number(item.rate) || 0);
                return (
                  <div
                    key={item.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-indigo-950 text-white text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        maxLength={240}
                        value={item.desc}
                        onChange={(e) => updateLineItem(idx, 'desc', e.target.value)}
                        placeholder="કામ / સેવાની વિગત લખો..."
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-medium focus:ring-2 focus:ring-indigo-700 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeLineItem(idx)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                        title="દૂર કરો"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pl-8">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                          નંગ / દિવસ
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.qty}
                          onChange={(e) => updateLineItem(idx, 'qty', e.target.value)}
                          className="w-full min-h-[38px] px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-center tabular-nums outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                          દર (Rate ₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.rate}
                          onChange={(e) => updateLineItem(idx, 'rate', e.target.value)}
                          className="w-full min-h-[38px] px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-right tabular-nums outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">
                          રકમ (₹)
                        </label>
                        <div className="w-full min-h-[38px] flex items-center justify-end px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-xs font-bold text-indigo-950 tabular-nums">
                          ₹{formatMoney(lineTotal)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payment & Totals */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3 mb-5">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  ડિસ્કાઉન્ટ (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.discount}
                  onChange={(e) =>
                    onChangeDraft((p) => ({
                      ...p,
                      discount: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-right tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                  જમા / એડવાન્સ (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.advance}
                  onChange={(e) =>
                    onChangeDraft((p) => ({
                      ...p,
                      advance: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="w-full min-h-[42px] px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-sm font-bold text-emerald-800 text-right tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  ચુકવણી રીત
                </label>
                <select
                  value={draft.paymentMode}
                  onChange={(e) =>
                    onChangeDraft((p) => ({ ...p, paymentMode: e.target.value }))
                  }
                  className="w-full min-h-[42px] px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none"
                >
                  <option value="રોકડ (Cash)">રોકડ (Cash)</option>
                  <option value="UPI / ઓનલાઈન">UPI / ઓનલાઈન</option>
                  <option value="બેંક ટ્રાન્સફર (Bank)">બેંક ટ્રાન્સફર</option>
                  <option value="બાકી (Credit)">બાકી (Credit)</option>
                </select>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200 flex justify-between items-center text-sm">
              <span className="font-bold text-slate-700">
                કુલ રકમ:{' '}
                <span className="text-indigo-950 font-extrabold tabular-nums">
                  ₹{formatMoney(grandTotal)}
                </span>
              </span>
              <span className="font-bold text-red-600">
                બાકી રકમ:{' '}
                <span className="font-extrabold tabular-nums">
                  ₹{formatMoney(balanceDue)}
                </span>
              </span>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSaveBill()}
              className="col-span-2 sm:col-span-1 min-h-[46px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded-xl shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{saving ? 'સેવ...' : 'સેવ કરો'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleDownloadPDF()}
              className="min-h-[46px] bg-indigo-950 hover:bg-indigo-900 disabled:opacity-60 text-white font-bold py-2.5 px-3 rounded-xl shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{exportingPdf ? 'PDF...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[46px] bg-amber-500 hover:bg-amber-400 text-indigo-950 font-bold py-2.5 px-3 rounded-xl shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>પ્રિન્ટ</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShareSummary()}
              className="col-span-2 sm:col-span-1 min-h-[46px] bg-slate-800 hover:bg-slate-900 text-white font-bold py-2.5 px-3 rounded-xl shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>શેર</span>
            </button>
          </div>
        </div>

        {/* Right: Live A4 Invoice Preview */}
        <div
          className={`lg:col-span-5 flex flex-col items-center ${
            mobileSubView === 'form' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="w-full flex items-center justify-between mb-2 px-1 no-print">
            <span className="text-xs font-bold text-slate-600">લાઈવ બિલ પ્રિવ્યુ</span>
            <span className="text-[11px] text-slate-500">
              પ્રિન્ટ / PDF માં પૂરું A4 બિલ નીકળશે
            </span>
          </div>

          <InvoicePreview
            settings={settings}
            billNo={draft.billNo}
            date={draft.date}
            custName={draft.custName}
            custMobile={draft.custMobile}
            custAddress={draft.custAddress}
            paymentMode={draft.paymentMode}
            items={draft.items}
            discount={draft.discount}
            advance={draft.advance}
            captureRef={captureRef}
          />

          {/* Quick mobile PDF/Print actions right under preview on mobile */}
          <div className="lg:hidden w-full grid grid-cols-2 gap-2.5 mt-4 no-print">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleDownloadPDF()}
              className="min-h-[46px] bg-indigo-950 text-white font-bold rounded-xl flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-amber-400" />
              A4 PDF ડાઉનલોડ
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[46px] bg-amber-500 text-indigo-950 font-bold rounded-xl flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              પ્રિન્ટ કરો
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
