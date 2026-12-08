export type PaymentStatus = 'paid' | 'pending';

export interface LineItem {
  id: string;
  desc: string;
  qty: number;
  rate: number;
}

export interface ShopSettings {
  shopName: string;
  address: string;
  mobile1: string;
  mobile2: string;
  bankName: string;
  bankHolderName: string;
  bankAc: string;
  bankIfsc: string;
  desc1: string;
  desc2: string;
  desc3: string;
  footerTerms: string;
  gsheetUrl: string;
  hidePortalHeader: boolean;
  hidePortalFooter: boolean;
  hideQuickServices: boolean;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface AuthorizedOperator {
  id: string; // sanitized email doc ID
  email: string;
  name: string;
  role: string;
  canGenerateBill: boolean;
  isAdmin: boolean;
  addedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LocalCredentialOperator {
  id: string;
  name: string;
  role: string;
  username: string;
  password: string;
  canGenerateBill: boolean;
  isAdmin: boolean;
}

export interface InvoiceBill {
  id: string;
  billNo: string;
  date: string;
  custName: string;
  custMobile: string;
  custAddress: string;
  eventType: string;
  notes: string;
  operatorName: string;
  operatorEmail: string;
  createdByUid: string;
  paymentMode: string;
  subtotal: number;
  discount: number;
  grandTotal: number;
  advance: number;
  balance: number;
  status: PaymentStatus;
  items: LineItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppTab = 'create' | 'history' | 'admin';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'krishnavideovison@gmail.com';
export const PRIMARY_ADMIN_USERNAME = 'mukeshdamor';
export const USER_CREATION_SECRET_CODE = '8756';

export const DEFAULT_LOCAL_OPERATORS: LocalCredentialOperator[] = [
  {
    id: 'op-admin-mukesh',
    name: 'મુકેશભાઈ ડામોર (Admin)',
    role: 'મુખ્ય એડમિન',
    username: 'mukeshdamor',
    password: 'Mukesh@3111',
    canGenerateBill: true,
    isAdmin: true,
  },
  {
    id: 'op-1',
    name: 'જીતેન્દ્રભાઈ (Jitendrabhai)',
    role: 'માલિક / ઓપરેટર',
    username: 'krishnadigital@gmail.com',
    password: 'admin123',
    canGenerateBill: true,
    isAdmin: false,
  },
];

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'ક્રીષ્ના ડીઝીટલ ફોટો સ્ટુડીયો એન્ડ સી.એસ.સી. સેન્ટર',
  address: 'મુ. બેલ્યો ડચકા બસ સ્ટેન્ડ, તા: મેઘરજ, જી. અરવલ્લી',
  mobile1: '9409411473',
  mobile2: '9510564221',
  bankName: 'BANK OF BARODA',
  bankHolderName: 'મુકેશભાઈ ડામોર',
  bankAc: '24800200007001',
  bankIfsc: 'BARB0BAKPAN',
  desc1:
    'લગ્ન પ્રસંગે ફોટો-વિડિયોગ્રાફીનું કામ સંતોષકારક કરી આપવામાં આવશે તથા અર્જન્ટ પાસપોર્ટ સાઈઝ ફોટો, ઝેરોક્ષ, લેમિનેશન, કલર પ્રિન્ટ.',
  desc2:
    'ઓનલાઇન/ઓફલાઇન કામ, પાનકાર્ડ, ડ્રાઇવિંગ લાઇસન્સ, વાહનના વીમાનું કામ, આવક-જાતિના દાખલા, ૭/૧૨ ઉતારા જેવા તમામ પ્રકારના કામ.',
  desc3: 'કેમેરા, લેપટોપ, પ્રોજેક્ટર વ્યાજબી ભાવે ભાડે આપવામાં આવશે.',
  footerTerms:
    '૧. બિલ મળ્યા પછી જ ઓર્ડરની ડિલિવરી કે ઓનલાઈન કામની પહોંચ આપવામાં આવશે.\n૨. ભાડે લીધેલ કેમેરા, લેપટોપ કે પ્રોજેક્ટર સમયસર અને સુરક્ષિત પરત કરવાના રહેશે. નુકસાનની જવાબદારી ગ્રાહકની રહેશે.',
  gsheetUrl: '',
  hidePortalHeader: false,
  hidePortalFooter: false,
  hideQuickServices: false,
};
