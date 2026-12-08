import * as XLSX from 'xlsx';
import { AuthorizedOperator, InvoiceBill, LineItem, ShopSettings } from '../types';
import { getTodayISO } from './invoiceUtils';

export const GSHEET_COLUMNS = [
  'Bill No',
  'Date',
  'Customer Name',
  'Customer Mobile',
  'Customer Address',
  'Event/Work Type',
  'Items Details',
  'Total Amount (₹)',
  'Advance Paid (₹)',
  'Balance Due (₹)',
  'Payment Status',
  'Payment Mode',
  'Operator Name',
  'Notes',
] as const;

export function formatBillForGSheetRow(b: InvoiceBill): Record<string, string | number> {
  const isPaid = (Number(b.balance) || 0) <= 0;
  const itemsSummary = (b.items || [])
    .map((i) => `${i.desc} (${i.qty || 1} x ₹${i.rate || 0})`)
    .join(' | ');

  return {
    'Bill No': b.billNo || '',
    Date: b.date || '',
    'Customer Name': b.custName || '',
    'Customer Mobile': b.custMobile || '',
    'Customer Address': b.custAddress || '',
    'Event/Work Type': b.eventType || '',
    'Items Details': itemsSummary,
    'Total Amount (₹)': Number(b.grandTotal) || 0,
    'Advance Paid (₹)': Number(b.advance) || 0,
    'Balance Due (₹)': Number(b.balance) || 0,
    'Payment Status': isPaid ? 'Paid' : 'Pending',
    'Payment Mode': b.paymentMode || 'રોકડ (Cash)',
    'Operator Name': b.operatorName || '',
    Notes: b.notes || '',
  };
}

export function exportBillsToExcel(bills: InvoiceBill[], userEmail?: string | null): void {
  const rows = bills.length
    ? bills.map(formatBillForGSheetRow)
    : [Object.fromEntries(GSHEET_COLUMNS.map((col) => [col, '']))];

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: [...GSHEET_COLUMNS] });
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 13 },
    { wch: 24 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
    { wch: 42 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 18 },
    { wch: 24 },
    { wch: 28 },
  ];

  const workbook = XLSX.utils.book_new();
  const sheetLabel = userEmail ? userEmail.split('@')[0].slice(0, 25) : 'Bills_Data';
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetLabel);

  const prefix = userEmail ? userEmail.replace('@gmail.com', '') : 'KDS_INVOICE';
  XLSX.writeFile(workbook, `${prefix}_GoogleSheet_${getTodayISO()}.xlsx`);
}

export function downloadGSheetTemplateFile(): void {
  const sampleRow = [
    {
      'Bill No': 'KDS-1001',
      Date: getTodayISO(),
      'Customer Name': 'પટેલ રમેશભાઈ (નમૂનો)',
      'Customer Mobile': '9876543210',
      'Customer Address': 'મેઘરજ',
      'Event/Work Type': 'લગ્ન પ્રસંગ ફોટો-વિડિયો',
      'Items Details': 'લગ્ન પ્રસંગ ફોટોગ્રાફી અને વિડિયોગ્રાફી પેકેજ (1 x ₹15000)',
      'Total Amount (₹)': 15000,
      'Advance Paid (₹)': 5000,
      'Balance Due (₹)': 10000,
      'Payment Status': 'Pending',
      'Payment Mode': 'રોકડ (Cash)',
      'Operator Name': 'જીતેન્દ્રભાઈ',
      Notes: 'કરિશ્મા આલ્બમ સાથે',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRow, { header: [...GSHEET_COLUMNS] });
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 13 },
    { wch: 24 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
    { wch: 42 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 18 },
    { wch: 22 },
    { wch: 28 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Bills_Template');
  XLSX.writeFile(workbook, 'KDS_INVOICE_GoogleSheet_Template.xlsx');
}

export function exportBillsToCSV(bills: InvoiceBill[]): void {
  const csvRows = [GSHEET_COLUMNS.join(',')];
  bills.forEach((b) => {
    const formatted = formatBillForGSheetRow(b);
    const row = GSHEET_COLUMNS.map((col) => {
      const val = formatted[col];
      return typeof val === 'number' ? String(val) : `"${String(val).replace(/"/g, '""')}"`;
    });
    csvRows.push(row.join(','));
  });

  const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KDS_INVOICE_Bills_${getTodayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseExcelOrCSVFile(
  file: File,
  currentUserEmail: string,
  currentUserName: string,
  currentUserUid: string,
  existingCount: number
): Promise<Omit<InvoiceBill, 'createdAt' | 'updatedAt'>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

  return jsonRows
    .filter((r) => Boolean(r['Customer Name'] || r['Bill No']))
    .map((r, idx) => {
      const grandTotal = Math.max(0, Number(r['Total Amount (₹)'] || r['Total Amount'] || 0) || 0);
      const advance = Math.max(0, Number(r['Advance Paid (₹)'] || r['Advance Paid'] || 0) || 0);
      const balanceRaw = r['Balance Due (₹)'];
      const balance =
        balanceRaw !== '' && balanceRaw !== undefined
          ? Math.max(0, Number(balanceRaw) || 0)
          : Math.max(0, grandTotal - advance);

      const rawItems = String(r['Items Details'] || '').trim();
      const parsedItems: LineItem[] = rawItems
        ? rawItems
            .split('|')
            .slice(0, 50)
            .map((part, pIdx) => ({
              id: `item_${Date.now()}_${idx}_${pIdx}`,
              desc: part.trim().slice(0, 240),
              qty: 1,
              rate: pIdx === 0 ? grandTotal : 0,
            }))
        : [
            {
              id: `item_${Date.now()}_${idx}_0`,
              desc: String(r['Event/Work Type'] || 'સેવા').slice(0, 240),
              qty: 1,
              rate: grandTotal,
            },
          ];

      const rawDate = String(r['Date'] || '').trim();
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayISO();

      return {
        id: `imp_${Date.now()}_${idx}`,
        billNo: String(r['Bill No'] || `KDS-${1001 + existingCount + idx}`).slice(0, 40),
        date: validDate,
        custName: String(r['Customer Name'] || 'ગ્રાહક').slice(0, 120),
        custMobile: String(r['Customer Mobile'] || '').slice(0, 25),
        custAddress: String(r['Customer Address'] || '').slice(0, 200),
        eventType: String(r['Event/Work Type'] || '').slice(0, 120),
        notes: String(r['Notes'] || '').slice(0, 500),
        operatorName: String(r['Operator Name'] || currentUserName).slice(0, 100),
        operatorEmail: currentUserEmail.toLowerCase().slice(0, 120),
        createdByUid: currentUserUid,
        paymentMode: String(r['Payment Mode'] || 'રોકડ (Cash)').slice(0, 40),
        subtotal: grandTotal,
        discount: 0,
        grandTotal,
        advance,
        balance,
        status: balance <= 0 ? 'paid' : 'pending',
        items: parsedItems,
      };
    });
}

export function downloadFullJSONBackup(
  settings: ShopSettings,
  operators: AuthorizedOperator[],
  bills: InvoiceBill[]
): void {
  const payload = {
    app: 'KDS INVOICE',
    exportedAt: new Date().toISOString(),
    settings,
    operators,
    bills,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KDS_INVOICE_Backup_${getTodayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
