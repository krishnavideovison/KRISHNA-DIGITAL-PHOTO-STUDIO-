import React from 'react';
import { LineItem, ShopSettings } from '../types';
import {
  formatDisplayDate,
  formatMoney,
  numberToGujaratiWords,
  toGujaratiDigits,
} from '../utils/invoiceUtils';

interface InvoicePreviewProps {
  settings: ShopSettings;
  billNo: string;
  date: string;
  custName: string;
  custMobile: string;
  custAddress: string;
  paymentMode: string;
  items: LineItem[];
  discount: number;
  advance: number;
  captureRef: React.RefObject<HTMLDivElement | null>;
}

export const InvoicePreview: React.FC<InvoicePreviewProps> = ({
  settings,
  billNo,
  date,
  custName,
  custMobile,
  custAddress,
  paymentMode,
  items,
  discount,
  advance,
  captureRef,
}) => {
  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.rate) || 0),
    0
  );
  const safeDiscount = Math.max(0, Number(discount) || 0);
  const safeAdvance = Math.max(0, Number(advance) || 0);
  const grandTotal = Math.max(0, subtotal - safeDiscount);
  const balance = Math.max(0, grandTotal - safeAdvance);
  const roundedTotal = Math.round(grandTotal);
  const minRows = Math.max(7, items.length);

  const shortShopSign = (settings.shopName || 'ક્રીષ્ના ડીઝીટલ ફોટો સ્ટુડીયો')
    .split('એન્ડ')[0]
    .trim();

  return (
    <div id="print-area-wrapper" className="w-full overflow-x-auto">
      <div
        ref={captureRef}
        id="invoice-capture-area"
        className="invoice-paper"
        style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
      >
        <div
          className="invoice-inner-border"
          style={{ borderColor: '#1e1b4b', backgroundColor: '#ffffff' }}
        >
          {/* TOP SECTION: HEADER + SERVICES + CUSTOMER + TABLE */}
          <div>
            {/* Auspicious Top Line */}
            <div
              className="flex justify-between items-center text-[11px] font-bold pb-1 mb-2"
              style={{ color: '#b45309', borderBottom: '1px solid #fde68a' }}
            >
              <span>|| શ્રી ગણેશાય નમઃ ||</span>
              <span
                className="px-3 py-0.5 rounded text-[10px] tracking-wide font-extrabold"
                style={{ backgroundColor: '#1e1b4b', color: '#fcd34d' }}
              >
                ઇન્વોઇસ / કેશ મેમો
              </span>
              <span>|| જય શ્રી કૃષ્ણ ||</span>
            </div>

            {/* Shop Title & Contacts */}
            <div className="text-center mb-2.5">
              <h2
                className="text-lg sm:text-xl font-extrabold tracking-tight leading-snug"
                style={{ color: '#1e1b4b' }}
              >
                {settings.shopName}
              </h2>
              <p className="text-xs font-semibold mt-0.5" style={{ color: '#334155' }}>
                {settings.address}
              </p>
              <div
                className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-1.5 text-[11px] font-bold py-1 px-3 rounded-md"
                style={{
                  color: '#1e1b4b',
                  backgroundColor: '#eef2ff',
                  border: '1px solid #e0e7ff',
                }}
              >
                <span className="tabular-nums">
                  જીતેન્દ્રભાઈ (Jitendrabhai): {settings.mobile1}
                </span>
                <span style={{ color: '#cbd5e1' }}>|</span>
                <span className="tabular-nums">
                  મુકેશભાઈ (Mukeshbhai): {settings.mobile2}
                </span>
              </div>
            </div>

            {/* Services Banner Box */}
            <div
              className="rounded-md p-2.5 mb-2.5 text-[11px] leading-relaxed"
              style={{
                backgroundColor: '#fffbeb',
                border: '1px solid #fcd34d',
                color: '#1e293b',
              }}
            >
              <p className="mb-1">
                <strong style={{ color: '#1e1b4b' }}>ફોટોગ્રાફી &amp; સ્ટુડિયો:</strong>{' '}
                {settings.desc1}
              </p>
              <p className="mb-1">
                <strong style={{ color: '#1e1b4b' }}>ઓનલાઇન/ઓફલાઇન &amp; CSC કામ:</strong>{' '}
                {settings.desc2}
              </p>
              <p className="font-semibold" style={{ color: '#065f46' }}>
                <strong style={{ color: '#047857' }}>ભાડે મળતી વસ્તુઓ:</strong>{' '}
                {settings.desc3}
              </p>
            </div>

            {/* Customer & Bill Info Grid */}
            <div
              className="grid grid-cols-12 rounded-md overflow-hidden text-xs mb-2.5"
              style={{ border: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}
            >
              <div
                className="col-span-7 p-2.5 space-y-1.5"
                style={{ borderRight: '1px solid #cbd5e1' }}
              >
                <div className="flex items-baseline gap-1">
                  <span className="font-bold w-24 shrink-0" style={{ color: '#1e1b4b' }}>
                    ગ્રાહકનું નામ:
                  </span>
                  <span
                    className="font-bold flex-1 pb-0.5"
                    style={{
                      color: '#0f172a',
                      borderBottom: '1px dotted #94a3b8',
                    }}
                  >
                    {custName.trim() || '_______________________'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold w-24 shrink-0" style={{ color: '#1e1b4b' }}>
                    મોબાઈલ નં.:
                  </span>
                  <span className="flex-1 tabular-nums" style={{ color: '#1e293b' }}>
                    {custMobile.trim() || '-'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold w-24 shrink-0" style={{ color: '#1e1b4b' }}>
                    સરનામું / ગામ:
                  </span>
                  <span className="flex-1" style={{ color: '#1e293b' }}>
                    {custAddress.trim() || '-'}
                  </span>
                </div>
              </div>
              <div
                className="col-span-5 p-2.5 flex flex-col justify-center space-y-2"
                style={{ backgroundColor: '#f8fafc' }}
              >
                <div className="flex justify-between items-center gap-1">
                  <span className="font-bold" style={{ color: '#1e1b4b' }}>
                    બિલ નંબર:
                  </span>
                  <span className="font-extrabold text-sm tabular-nums" style={{ color: '#b91c1c' }}>
                    {billNo || 'KDS-1001'}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-1">
                  <span className="font-bold" style={{ color: '#1e1b4b' }}>
                    તારીખ:
                  </span>
                  <span className="font-semibold tabular-nums" style={{ color: '#1e293b' }}>
                    {formatDisplayDate(date)}
                  </span>
                </div>
              </div>
            </div>

            {/* Itemized Table */}
            <div
              className="rounded-md overflow-hidden mb-2.5"
              style={{ border: '1px solid #1e1b4b' }}
            >
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr style={{ backgroundColor: '#1e1b4b', color: '#ffffff' }}>
                    <th
                      className="py-1.5 px-2 text-center w-10"
                      style={{ borderRight: '1px solid #4338ca' }}
                    >
                      ક્રમ
                    </th>
                    <th
                      className="py-1.5 px-2.5 text-left"
                      style={{ borderRight: '1px solid #4338ca' }}
                    >
                      કામ / સેવાની વિગત (Description)
                    </th>
                    <th
                      className="py-1.5 px-2 text-center w-16"
                      style={{ borderRight: '1px solid #4338ca' }}
                    >
                      નંગ/દિવસ
                    </th>
                    <th
                      className="py-1.5 px-2 text-right w-20"
                      style={{ borderRight: '1px solid #4338ca' }}
                    >
                      દર (₹)
                    </th>
                    <th className="py-1.5 px-2.5 text-right w-24">રકમ (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: minRows }).map((_, idx) => {
                    const item = items[idx];
                    const hasContent =
                      item && (item.desc.trim() !== '' || (Number(item.rate) || 0) > 0);
                    const qty = Number(item?.qty) || 1;
                    const rate = Number(item?.rate) || 0;
                    const rowAmt = qty * rate;

                    return (
                      <tr
                        key={item?.id || `empty-${idx}`}
                        style={{
                          backgroundColor: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                          borderTop: '1px solid #e2e8f0',
                        }}
                      >
                        <td
                          className="py-1.5 px-2 text-center font-semibold"
                          style={{
                            color: hasContent ? '#475569' : '#cbd5e1',
                            borderRight: '1px solid #e2e8f0',
                          }}
                        >
                          {toGujaratiDigits(idx + 1)}
                        </td>
                        <td
                          className="py-1.5 px-2.5 font-semibold"
                          style={{
                            color: '#0f172a',
                            borderRight: '1px solid #e2e8f0',
                          }}
                        >
                          {hasContent ? item.desc : '\u00A0'}
                        </td>
                        <td
                          className="py-1.5 px-2 text-center tabular-nums"
                          style={{
                            color: '#334155',
                            borderRight: '1px solid #e2e8f0',
                          }}
                        >
                          {hasContent ? qty : '\u00A0'}
                        </td>
                        <td
                          className="py-1.5 px-2 text-right tabular-nums"
                          style={{
                            color: '#334155',
                            borderRight: '1px solid #e2e8f0',
                          }}
                        >
                          {hasContent ? formatMoney(rate) : '\u00A0'}
                        </td>
                        <td
                          className="py-1.5 px-2.5 text-right font-bold tabular-nums"
                          style={{ color: '#0f172a' }}
                        >
                          {hasContent ? formatMoney(rowAmt) : '\u00A0'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* BOTTOM SECTION: BANK DETAILS + TOTALS + SIGNATURE */}
          <div>
            <div className="grid grid-cols-12 gap-2.5 mb-2.5">
              {/* Bank Details */}
              <div
                className="col-span-7 rounded-md p-2.5 flex flex-col justify-between"
                style={{
                  backgroundColor: '#eef2ff',
                  border: '1.5px solid #c7d2fe',
                }}
              >
                <div>
                  <div
                    className="flex items-center justify-between pb-1 mb-1.5"
                    style={{ borderBottom: '1px solid #c7d2fe' }}
                  >
                    <span className="text-[11px] font-extrabold" style={{ color: '#1e1b4b' }}>
                      બેંક ખાતાની વિગત (માલિકનું ખાતું)
                    </span>
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded font-bold"
                      style={{
                        backgroundColor: '#ffffff',
                        color: '#3730a3',
                        border: '1px solid #c7d2fe',
                      }}
                    >
                      NEFT / UPI
                    </span>
                  </div>
                  <div className="text-[11px] space-y-0.5" style={{ color: '#1e293b' }}>
                    {settings.bankHolderName?.trim() && (
                      <p>
                        <span className="font-bold" style={{ color: '#475569' }}>
                          માલિકનું નામ:{' '}
                        </span>
                        <strong style={{ color: '#1e1b4b' }}>{settings.bankHolderName}</strong>
                      </p>
                    )}
                    <p>
                      <span className="font-bold" style={{ color: '#475569' }}>
                        બેંકનું નામ:{' '}
                      </span>
                      <strong style={{ color: '#1e1b4b' }}>{settings.bankName}</strong>
                    </p>
                    <p className="tabular-nums">
                      <span className="font-bold" style={{ color: '#475569' }}>
                        ખાતા નંબર (A/C):{' '}
                      </span>
                      <strong className="tracking-wider" style={{ color: '#1e1b4b' }}>
                        {settings.bankAc}
                      </strong>
                    </p>
                    <p className="tabular-nums">
                      <span className="font-bold" style={{ color: '#475569' }}>
                        IFSC કોડ:{' '}
                      </span>
                      <strong className="tracking-wider" style={{ color: '#1e1b4b' }}>
                        {settings.bankIfsc}
                      </strong>
                    </p>
                  </div>
                </div>
                <div
                  className="mt-2 pt-1.5 text-[10px] flex justify-between"
                  style={{ borderTop: '1px solid #c7d2fe', color: '#334155' }}
                >
                  <span>
                    <strong>ચુકવણી રીત:</strong> {paymentMode}
                  </span>
                  <span className="font-bold" style={{ color: '#065f46' }}>
                    આભાર!
                  </span>
                </div>
              </div>

              {/* Financial Totals */}
              <div
                className="col-span-5 rounded-md overflow-hidden text-xs flex flex-col justify-between"
                style={{ border: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}
              >
                <div>
                  <div
                    className="flex justify-between px-2.5 py-1.5"
                    style={{ borderBottom: '1px solid #e2e8f0' }}
                  >
                    <span className="font-semibold" style={{ color: '#475569' }}>
                      કુલ ટોટલ:
                    </span>
                    <span className="font-bold tabular-nums" style={{ color: '#1e293b' }}>
                      ₹{formatMoney(subtotal)}
                    </span>
                  </div>
                  {safeDiscount > 0 && (
                    <div
                      className="flex justify-between px-2.5 py-1.5"
                      style={{ borderBottom: '1px solid #e2e8f0' }}
                    >
                      <span className="font-semibold" style={{ color: '#475569' }}>
                        ડિસ્કાઉન્ટ (-):
                      </span>
                      <span className="font-semibold tabular-nums" style={{ color: '#b45309' }}>
                        ₹{formatMoney(safeDiscount)}
                      </span>
                    </div>
                  )}
                  <div
                    className="flex justify-between px-2.5 py-1.5"
                    style={{
                      backgroundColor: '#f1f5f9',
                      borderBottom: '1px solid #e2e8f0',
                    }}
                  >
                    <span className="font-bold" style={{ color: '#1e1b4b' }}>
                      ગ્રાન્ડ ટોટલ:
                    </span>
                    <span className="font-extrabold tabular-nums" style={{ color: '#1e1b4b' }}>
                      ₹{formatMoney(grandTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between px-2.5 py-1.5" style={{ color: '#065f46' }}>
                    <span className="font-semibold">જમા / એડવાન્સ:</span>
                    <span className="font-bold tabular-nums">₹{formatMoney(safeAdvance)}</span>
                  </div>
                </div>
                <div
                  className="flex justify-between px-2.5 py-2 font-extrabold text-sm"
                  style={{ backgroundColor: '#1e1b4b', color: '#ffffff' }}
                >
                  <span>બાકી રકમ:</span>
                  <span className="tabular-nums" style={{ color: '#fcd34d' }}>
                    ₹{formatMoney(balance)}
                  </span>
                </div>
              </div>
            </div>

            {/* Amount in Words */}
            <div
              className="rounded px-2.5 py-1.5 text-[11px] mb-2.5"
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                color: '#334155',
              }}
            >
              <strong style={{ color: '#1e1b4b' }}>કુલ રકમ શબ્દોમાં:</strong>{' '}
              <span className="font-semibold">
                ₹{formatMoney(roundedTotal)}/- ({numberToGujaratiWords(roundedTotal)})
              </span>
            </div>

            {/* Terms & Signature */}
            <div
              className="flex justify-between items-end pt-2 text-[10px]"
              style={{ borderTop: '1px solid #cbd5e1', color: '#475569' }}
            >
              <div className="max-w-[65%] space-y-0.5 leading-snug">
                <p className="font-bold" style={{ color: '#1e293b' }}>
                  નિયમો અને શરતો:
                </p>
                <p className="whitespace-pre-line">{settings.footerTerms}</p>
              </div>
              <div className="text-right">
                <div className="h-9" />
                <p className="font-extrabold text-xs" style={{ color: '#1e1b4b' }}>
                  ફોર, {shortShopSign}
                </p>
                <p className="text-[10px]" style={{ color: '#64748b' }}>
                  (અધિકૃત સહી / સિક્કો)
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
