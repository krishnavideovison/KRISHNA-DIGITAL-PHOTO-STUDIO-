import { LineItem, ShopSettings } from '../types';
import { getTodayISO } from './invoiceUtils';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  shopNameMax: 140,
  addressMax: 240,
  mobileMax: 25,
  bankNameMax: 80,
  bankHolderNameMax: 100,
  bankAcMax: 40,
  bankIfscMax: 20,
  desc1Max: 400,
  desc2Max: 400,
  desc3Max: 300,
  footerTermsMax: 600,
  gsheetUrlMax: 400,
  emailMin: 5,
  emailMax: 120,
  gmailPattern: /^[a-z0-9._%+\-]+@gmail\.com$/,
  operatorNameMax: 80,
  operatorRoleMax: 50,
  billNoMax: 40,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  custNameMax: 120,
  custAddressMax: 200,
  eventTypeMax: 120,
  notesMax: 500,
  billOperatorNameMax: 100,
  paymentModeMax: 40,
  itemDescMax: 240,
  maxItems: 50,
} as const;

export function sanitizeShopSettings(input: ShopSettings): ShopSettings {
  return {
    shopName: (input.shopName || 'KDS INVOICE').trim().slice(0, FIELD_LIMITS.shopNameMax),
    address: (input.address || '-').trim().slice(0, FIELD_LIMITS.addressMax),
    mobile1: (input.mobile1 || '').trim().slice(0, FIELD_LIMITS.mobileMax),
    mobile2: (input.mobile2 || '').trim().slice(0, FIELD_LIMITS.mobileMax),
    bankName: (input.bankName || '').trim().slice(0, FIELD_LIMITS.bankNameMax),
    bankHolderName: (input.bankHolderName || '').trim().slice(0, FIELD_LIMITS.bankHolderNameMax),
    bankAc: (input.bankAc || '').trim().slice(0, FIELD_LIMITS.bankAcMax),
    bankIfsc: (input.bankIfsc || '').trim().slice(0, FIELD_LIMITS.bankIfscMax),
    desc1: (input.desc1 || '').trim().slice(0, FIELD_LIMITS.desc1Max),
    desc2: (input.desc2 || '').trim().slice(0, FIELD_LIMITS.desc2Max),
    desc3: (input.desc3 || '').trim().slice(0, FIELD_LIMITS.desc3Max),
    footerTerms: (input.footerTerms || '').trim().slice(0, FIELD_LIMITS.footerTermsMax),
    gsheetUrl: (input.gsheetUrl || '').trim().slice(0, FIELD_LIMITS.gsheetUrlMax),
    hidePortalHeader: Boolean(input.hidePortalHeader),
    hidePortalFooter: Boolean(input.hidePortalFooter),
    hideQuickServices: Boolean(input.hideQuickServices),
  };
}

export function sanitizeBillItems(items: LineItem[]): LineItem[] {
  return items
    .filter((i) => i.desc.trim() || (Number(i.rate) || 0) > 0)
    .slice(0, FIELD_LIMITS.maxItems)
    .map((item, idx) => ({
      id: (item.id || `item_${Date.now()}_${idx}`).replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64),
      desc: item.desc.trim().slice(0, FIELD_LIMITS.itemDescMax),
      qty: Math.max(0, Number(item.qty) || 0),
      rate: Math.max(0, Number(item.rate) || 0),
    }));
}

export function sanitizeDate(dateStr: string): string {
  const trimmed = (dateStr || '').trim();
  return FIELD_LIMITS.datePattern.test(trimmed) ? trimmed : getTodayISO();
}

export function isValidGmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (
    normalized.length >= FIELD_LIMITS.emailMin &&
    normalized.length <= FIELD_LIMITS.emailMax &&
    FIELD_LIMITS.gmailPattern.test(normalized)
  );
}
