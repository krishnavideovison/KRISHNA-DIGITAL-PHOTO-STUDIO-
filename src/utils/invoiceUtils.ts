import { InvoiceBill } from '../types';

export function formatMoney(val: number | string | undefined): string {
  const num = Number(val) || 0;
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function toGujaratiDigits(num: number | string): string {
  const gujDigits = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];
  return String(num).replace(/\d/g, (d) => gujDigits[Number(d)] ?? d);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextBillNumber(bills: InvoiceBill[]): string {
  if (!bills.length) return 'KDS-1001';
  let maxNum = 1000;
  bills.forEach((b) => {
    const match = String(b.billNo).match(/(\d+)$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  });
  return `KDS-${maxNum + 1}`;
}

export function numberToGujaratiWords(inputNum: number): string {
  let num = Math.round(Number(inputNum) || 0);
  if (num <= 0) return 'શૂન્ય રૂપિયા પૂરા';

  const words0to99 = [
    '', 'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ', 'છ', 'સાત', 'આઠ', 'નવ',
    'દસ', 'અગિયાર', 'બાર', 'તેર', 'ચૌદ', 'પંદર', 'સોળ', 'સત્તર', 'અઢાર', 'ઓગણીસ',
    'વીસ', 'એકવીસ', 'બાવીસ', 'ત્રેવીસ', 'ચોવીસ', 'પચ્ચીસ', 'છવ્વીસ', 'સત્તાવીસ', 'અઠ્ઠાવીસ', 'ઓગણત્રીસ',
    'ત્રીસ', 'એકત્રીસ', 'બત્રીસ', 'તેત્રીસ', 'ચોત્રીસ', 'પાંત્રીસ', 'છત્રીસ', 'સાડત્રીસ', 'આડત્રીસ', 'ઓગણચાલીસ',
    'ચાલીસ', 'એકતાલીસ', 'બેતાલીસ', 'તેતાલીસ', 'ચુંમાલીસ', 'પિસ્તાલીસ', 'છેતાલીસ', 'સુડતાલીસ', 'અડતાલીસ', 'ઓગણપચાસ',
    'પચાસ', 'એકાવન', 'બાવન', 'ત્રેપન', 'ચોપન', 'પંચાવન', 'છપ્પન', 'સત્તાવન', 'અઠ્ઠાવન', 'ઓગણસાઠ',
    'સાઠ', 'એકસઠ', 'બાસઠ', 'ત્રેસઠ', 'ચોસઠ', 'પાંસઠ', 'છાસઠ', 'સડસઠ', 'અડસઠ', 'ઓગણસિત્તેર',
    'સિત્તેર', 'એકોતેર', 'બોતેર', 'તોતેર', 'ચુંમોતેર', 'પંચોતેર', 'છોતેર', 'સિત્યોતેર', 'ઇઠ્યોતેર', 'ઓગણએંસી',
    'એંસી', 'એક્યાસી', 'બ્યાસી', 'ત્યાસી', 'ચોર્યાસી', 'પંચાસી', 'છ્યાસી', 'સિત્યાસી', 'અઠ્યાસી', 'નેવ્યાસી',
    'નેવું', 'એકાણું', 'બાણું', 'ત્રાણું', 'ચોરાણું', 'પંચાણું', 'છન્નું', 'સત્તાણું', 'અઠ્ઠાણું', 'નવ્વાણું',
  ];

  const twoDigitOrHundred = (n: number): string => {
    const parts: string[] = [];
    if (n >= 100) {
      const hundreds = Math.floor(n / 100);
      parts.push(`${words0to99[hundreds]} સો`);
      n %= 100;
    }
    if (n > 0) {
      parts.push(words0to99[n]);
    }
    return parts.join(' ');
  };

  const resultParts: string[] = [];
  if (num >= 10000000) {
    const crore = Math.floor(num / 10000000);
    resultParts.push(`${twoDigitOrHundred(crore)} કરોડ`);
    num %= 10000000;
  }
  if (num >= 100000) {
    const lakh = Math.floor(num / 100000);
    resultParts.push(`${words0to99[lakh]} લાખ`);
    num %= 100000;
  }
  if (num >= 1000) {
    const thousand = Math.floor(num / 1000);
    resultParts.push(`${words0to99[thousand]} હજાર`);
    num %= 1000;
  }
  if (num > 0) {
    resultParts.push(twoDigitOrHundred(num));
  }

  return `${resultParts.join(' ').trim()} રૂપિયા પૂરા`;
}
