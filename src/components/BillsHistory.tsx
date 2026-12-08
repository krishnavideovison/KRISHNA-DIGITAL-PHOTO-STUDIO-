import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Search,
  Trash2,
  Edit3,
  PlusCircle,
} from 'lucide-react';
import { InvoiceBill } from '../types';
import { formatDisplayDate, formatMoney } from '../utils/invoiceUtils';
import { exportBillsToCSV, exportBillsToExcel } from '../utils/excelBackup';

interface BillsHistoryProps {
  bills: InvoiceBill[];
  currentUserEmail: string;
  currentUserUid: string;
  isAdmin: boolean;
  onEditBill: (bill: InvoiceBill) => void;
  onDeleteBill: (bill: InvoiceBill) => void;
  onCreateNew: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const BillsHistory: React.FC<BillsHistoryProps> = ({
  bills,
  currentUserEmail,
  currentUserUid,
  isAdmin,
  onEditBill,
  onDeleteBill,
  onCreateNew,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [operatorFilter, setOperatorFilter] = useState('all');

  const stats = useMemo(() => {
    let totalRevenue = 0;
    let totalReceived = 0;
    let totalPending = 0;
    bills.forEach((b) => {
      totalRevenue += Number(b.grandTotal) || 0;
      totalReceived += Number(b.advance) || 0;
      totalPending += Number(b.balance) || 0;
    });
    return { totalRevenue, totalReceived, totalPending };
  }, [bills]);

  const operatorOptions = useMemo(() => {
    const unique = new Set<string>();
    bills.forEach((b) => {
      if (b.operatorName) unique.add(b.operatorName);
    });
    return Array.from(unique);
  }, [bills]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bills.filter((b) => {
      const matchesQuery =
        !q ||
        (b.custName && b.custName.toLowerCase().includes(q)) ||
        (b.custMobile && b.custMobile.toLowerCase().includes(q)) ||
        (b.billNo && b.billNo.toLowerCase().includes(q));

      const isPaid = Number(b.balance) <= 0;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'paid' && isPaid) ||
        (statusFilter === 'pending' && !isPaid);

      const matchesOp =
        operatorFilter === 'all' || b.operatorName === operatorFilter;

      return matchesQuery && matchesStatus && matchesOp;
    });
  }, [bills, searchQuery, statusFilter, operatorFilter]);

  const handleExportExcel = () => {
    exportBillsToExcel(filteredBills.length ? filteredBills : bills, currentUserEmail);
    onToast('Google Sheet / Excel (.xlsx) ફાઈલ ડાઉનલોડ થઈ ગઈ!', 'success');
  };

  const handleExportCSV = () => {
    const source = filteredBills.length ? filteredBills : bills;
    if (!source.length) {
      onToast('એક્સપોર્ટ કરવા માટે કોઈ સેવ કરેલા બિલ નથી!', 'error');
      return;
    }
    exportBillsToCSV(source);
    onToast('CSV ફાઈલ ડાઉનલોડ થઈ ગઈ!', 'success');
  };

  return (
    <div className="space-y-4 no-print">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs font-semibold text-slate-500">કુલ સેવ કરેલા બિલ</p>
          <p className="text-2xl font-extrabold text-indigo-950 mt-1 tabular-nums">
            {bills.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs font-semibold text-slate-500">કુલ બિલિંગ રકમ</p>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1 tabular-nums">
            ₹{formatMoney(stats.totalRevenue)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs font-semibold text-slate-500">કુલ જમા રકમ</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1 tabular-nums">
            ₹{formatMoney(stats.totalReceived)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <p className="text-xs font-semibold text-slate-500">કુલ બાકી લેણું</p>
          <p className="text-2xl font-extrabold text-red-600 mt-1 tabular-nums">
            ₹{formatMoney(stats.totalPending)}
          </p>
        </div>
      </div>

      {/* Search, Filter & Export Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ગ્રાહકનું નામ, મોબાઈલ કે બિલ નંબર શોધો..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-700 outline-none"
            />
          </div>

          {/* Interactive Status Filter Control */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'બધા' },
                { id: 'paid', label: 'જમા (Paid)' },
                { id: 'pending', label: 'બાકી (Due)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-2 min-h-[36px] text-xs font-bold rounded-lg transition whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-white text-indigo-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={operatorFilter}
            onChange={(e) => setOperatorFilter(e.target.value)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white outline-none"
          >
            <option value="all">બધા ઓપરેટર</option>
            {operatorOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel / Google Sheet</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="min-h-[44px] bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredBills.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-14 px-4 text-center space-y-3">
          <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <p className="text-slate-700 font-bold text-sm">
              {bills.length === 0
                ? 'હજુ સુધી કોઈ બિલ સેવ કરેલ નથી.'
                : 'તમારી શોધ મુજબ કોઈ બિલ મળ્યું નથી.'}
            </p>
            <p className="text-xs text-slate-500">
              નવું બિલ બનાવી સેવ કરતા જ અહીં લાઈવ દેખાશે.
            </p>
          </div>
          {bills.length === 0 && (
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-2 min-h-[44px] inline-flex items-center gap-2 bg-indigo-950 hover:bg-indigo-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-amber-400" />
              <span>પહેલું બિલ બનાવો</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Touch Card List */}
          <div className="md:hidden space-y-3">
            {filteredBills.map((b) => {
              const isPaid = Number(b.balance) <= 0;
              const canDelete = isAdmin || b.createdByUid === currentUserUid;
              const itemsSummary = (b.items || [])
                .map((i) => i.desc)
                .filter(Boolean)
                .join(', ');

              return (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 tabular-nums">
                        <span className="font-extrabold text-indigo-950">{b.billNo}</span>
                        <span className="mx-1.5">·</span>
                        <span>{formatDisplayDate(b.date)}</span>
                      </p>
                      <h3 className="text-sm font-bold text-slate-900 truncate mt-0.5">
                        {b.custName}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {b.custMobile || '-'}
                        {b.custAddress ? ` · ${b.custAddress}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        isPaid ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {isPaid ? 'પૂર્ણ જમા' : `બાકી ₹${formatMoney(b.balance)}`}
                    </span>
                  </div>

                  {itemsSummary && (
                    <p className="text-xs text-slate-600 line-clamp-2 border-t border-slate-100 pt-2">
                      {itemsSummary}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-2.5">
                    <div className="space-y-0.5 tabular-nums">
                      <span className="text-slate-500">કુલ: </span>
                      <strong className="text-indigo-950">₹{formatMoney(b.grandTotal)}</strong>
                      <span className="mx-1.5 text-slate-300">|</span>
                      <span className="text-slate-500">જમા: </span>
                      <strong className="text-emerald-700">₹{formatMoney(b.advance)}</strong>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditBill(b)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>ખોલો</span>
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteBill(b)}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                          title="ડિલીટ કરો"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop High-Density Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs">
                    <th className="py-3 px-4 font-bold">બિલ નં.</th>
                    <th className="py-3 px-4 font-bold">તારીખ</th>
                    <th className="py-3 px-4 font-bold">ગ્રાહકનું નામ &amp; મોબાઈલ</th>
                    <th className="py-3 px-4 font-bold">કામની વિગત</th>
                    <th className="py-3 px-4 font-bold">ઓપરેટર</th>
                    <th className="py-3 px-4 font-bold text-right">કુલ રકમ</th>
                    <th className="py-3 px-4 font-bold text-right">જમા</th>
                    <th className="py-3 px-4 font-bold text-right">બાકી / સ્થિતિ</th>
                    <th className="py-3 px-4 font-bold text-center">એક્શન</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBills.map((b) => {
                    const itemsSummary = (b.items || [])
                      .map((i) => i.desc)
                      .filter(Boolean)
                      .join(', ');
                    const isPaid = Number(b.balance) <= 0;
                    const canDelete = isAdmin || b.createdByUid === currentUserUid;

                    return (
                      <tr key={b.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4 font-extrabold text-indigo-950 whitespace-nowrap tabular-nums">
                          {b.billNo}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(b.date)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{b.custName}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {b.custMobile || '-'}
                            {b.custAddress ? ` · ${b.custAddress}` : ''}
                          </div>
                        </td>
                        <td
                          className="py-3 px-4 max-w-xs truncate text-xs text-slate-700"
                          title={itemsSummary}
                        >
                          {itemsSummary || '-'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-indigo-800 whitespace-nowrap">
                          {b.operatorName || '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                          ₹{formatMoney(b.grandTotal)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                          ₹{formatMoney(b.advance)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                          {isPaid ? (
                            <span className="text-xs font-bold text-emerald-700">
                              પૂર્ણ જમા
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-red-600">
                              ₹{formatMoney(b.balance)} બાકી
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditBill(b)}
                              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>ખોલો / એડિટ</span>
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteBill(b)}
                                className="p-2 min-w-[36px] min-h-[36px] rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition cursor-pointer"
                                title="ડિલીટ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
