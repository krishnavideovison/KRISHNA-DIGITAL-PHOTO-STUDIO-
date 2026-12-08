import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FolderOpen,
  Info,
  LogOut,
  PlusCircle,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  emailToDocId,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from './firebase';
import {
  AppTab,
  AuthorizedOperator,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_LOCAL_OPERATORS,
  DEFAULT_SETTINGS,
  InvoiceBill,
  LocalCredentialOperator,
  ShopSettings,
  ToastMessage,
} from './types';
import {
  getNextBillNumber,
  getTodayISO,
} from './utils/invoiceUtils';
import {
  FIELD_LIMITS,
  sanitizeBillItems,
  sanitizeDate,
  sanitizeShopSettings,
} from './utils/validation';
import { exportBillsToExcel, formatBillForGSheetRow } from './utils/excelBackup';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { BillCreator, BillDraft } from './components/BillCreator';
import { BillsHistory } from './components/BillsHistory';
import { AdminPanel } from './components/AdminPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';

const LOCAL_KEYS = {
  SETTINGS: 'kds_invoice_settings_v3',
  OPERATORS: 'kds_invoice_operators_v3',
  BILLS: 'kds_invoice_bills_v3',
  SESSION: 'kds_invoice_session_v3',
};

function createBlankDraft(bills: InvoiceBill[]): BillDraft {
  return {
    editingId: null,
    billNo: getNextBillNumber(bills),
    date: getTodayISO(),
    custName: '',
    custMobile: '',
    custAddress: '',
    eventType: '',
    notes: '',
    paymentMode: 'રોકડ (Cash)',
    discount: 0,
    advance: 0,
    items: [{ id: `item_${Date.now()}`, desc: '', qty: 1, rate: 0 }],
  };
}

function readLocalJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const PortalWorkspace: React.FC = () => {
  // Auth state (Firebase Google OR Local Username/Password)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingAuthDoc, setCheckingAuthDoc] = useState(false);
  const [cloudOperatorDoc, setCloudOperatorDoc] = useState<AuthorizedOperator | null>(null);

  const [localOperators, setLocalOperators] = useState<LocalCredentialOperator[]>(() => {
    const stored = readLocalJSON<LocalCredentialOperator[]>(
      LOCAL_KEYS.OPERATORS,
      DEFAULT_LOCAL_OPERATORS
    );
    return stored.length ? stored : DEFAULT_LOCAL_OPERATORS;
  });

  const [credentialUser, setCredentialUser] = useState<LocalCredentialOperator | null>(() => {
    try {
      const raw = sessionStorage.getItem(LOCAL_KEYS.SESSION);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { username?: string };
      const ops = readLocalJSON<LocalCredentialOperator[]>(
        LOCAL_KEYS.OPERATORS,
        DEFAULT_LOCAL_OPERATORS
      );
      return (
        ops.find(
          (o) =>
            o.username.toLowerCase() === (parsed.username || '').toLowerCase() &&
            o.canGenerateBill
        ) || null
      );
    } catch {
      return null;
    }
  });

  // App Data State
  const [settings, setSettings] = useState<ShopSettings>(() =>
    sanitizeShopSettings({
      ...DEFAULT_SETTINGS,
      ...readLocalJSON<Partial<ShopSettings>>(LOCAL_KEYS.SETTINGS, {}),
    })
  );
  const [localBills, setLocalBills] = useState<InvoiceBill[]>(() =>
    readLocalJSON<InvoiceBill[]>(LOCAL_KEYS.BILLS, [])
  );
  const [cloudBills, setCloudBills] = useState<InvoiceBill[]>([]);
  const [cloudOperators, setCloudOperators] = useState<AuthorizedOperator[]>([]);

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<AppTab>('create');
  const [mobileSubView, setMobileSubView] = useState<'form' | 'preview'>('form');
  const [savingBill, setSavingBill] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = `${Date.now()}_${Math.random()}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  // Persist local operators/settings/bills when updated
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_KEYS.OPERATORS, JSON.stringify(localOperators));
    } catch {
      // ignore storage quota errors
    }
  }, [localOperators]);

  // Boot Firestore connection check
  useEffect(() => {
    void testConnection();
  }, []);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Verify Gmail authorization in Firestore when Google user signs in
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.email) {
      setCloudOperatorDoc(null);
      setCheckingAuthDoc(false);
      return;
    }

    let cancelled = false;
    setCheckingAuthDoc(true);
    const lowerEmail = firebaseUser.email.toLowerCase();
    const docId = emailToDocId(lowerEmail);

    const checkOperator = async () => {
      try {
        const snap = await getDoc(doc(db, 'operators', docId));
        if (cancelled) return;
        if (snap.exists()) {
          setCloudOperatorDoc({
            id: snap.id,
            ...(snap.data() as Omit<AuthorizedOperator, 'id'>),
          });
        } else {
          setCloudOperatorDoc(null);
        }
      } catch (err) {
        if (lowerEmail !== BOOTSTRAPPED_ADMIN_EMAIL) {
          handleFirestoreError(err, OperationType.GET, `operators/${docId}`);
        }
      } finally {
        if (!cancelled) setCheckingAuthDoc(false);
      }
    };

    void checkOperator();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  const isBootstrappedGoogleAdmin =
    Boolean(firebaseUser?.email) &&
    firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
    firebaseUser?.emailVerified === true;

  const isGoogleAuthorized =
    Boolean(firebaseUser) &&
    (isBootstrappedGoogleAdmin || Boolean(cloudOperatorDoc?.canGenerateBill));

  const authMode: 'google' | 'credentials' | null = isGoogleAuthorized
    ? 'google'
    : credentialUser
      ? 'credentials'
      : null;

  const isAdmin =
    authMode === 'google'
      ? isBootstrappedGoogleAdmin ||
        Boolean(cloudOperatorDoc?.isAdmin && cloudOperatorDoc?.canGenerateBill)
      : Boolean(credentialUser?.isAdmin);

  const currentUserName =
    authMode === 'google'
      ? cloudOperatorDoc?.name || firebaseUser?.displayName || 'ઓપરેટર'
      : credentialUser?.name || 'ઓપરેટર';

  const currentUserEmail =
    authMode === 'google'
      ? (firebaseUser?.email || '').toLowerCase()
      : credentialUser?.username || '';

  const currentUserUid =
    authMode === 'google'
      ? firebaseUser?.uid || 'google-user'
      : credentialUser?.id || 'local-user';

  const bills = authMode === 'google' ? cloudBills : localBills;

  const [draft, setDraft] = useState<BillDraft>(() => createBlankDraft(bills));

  // Keep billNo synced on first load if draft is untouched
  useEffect(() => {
    setDraft((prev) => {
      if (
        !prev.editingId &&
        !prev.custName.trim() &&
        prev.items.length === 1 &&
        !prev.items[0].desc.trim()
      ) {
        return { ...prev, billNo: getNextBillNumber(bills) };
      }
      return prev;
    });
  }, [bills]);

  // Firestore real-time listeners when Google-authorized
  useEffect(() => {
    if (authMode !== 'google' || !firebaseUser) return;

    // 1. Settings listener (doc 'settings/shop')
    const settingsRef = doc(db, 'settings', 'shop');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          setSettings(sanitizeShopSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as ShopSettings) }));
        } else if (isAdmin) {
          // Seed initial shop settings once for bootstrapped admin
          const initial = sanitizeShopSettings(DEFAULT_SETTINGS);
          void setDoc(settingsRef, {
            ...initial,
            updatedByUid: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          }).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'settings/shop'));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/shop')
    );

    // 2. Bills listener (bounded to latest 200 bills)
    const billsQuery = query(
      collection(db, 'bills'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const unsubBills = onSnapshot(
      billsQuery,
      (snap) => {
        const list: InvoiceBill[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InvoiceBill, 'id'>),
        }));
        setCloudBills(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bills')
    );

    // 3. Operators listener (admin-only per firestore.rules)
    let unsubOps: (() => void) | undefined;
    if (isAdmin) {
      const opsQuery = query(collection(db, 'operators'), limit(100));
      unsubOps = onSnapshot(
        opsQuery,
        (snap) => {
          const list: AuthorizedOperator[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AuthorizedOperator, 'id'>),
          }));
          setCloudOperators(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'operators')
      );
    }

    return () => {
      unsubSettings();
      unsubBills();
      if (unsubOps) unsubOps();
    };
  }, [authMode, firebaseUser, isAdmin]);

  // Auth Handlers
  const handleSignInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
    setCredentialUser(null);
    sessionStorage.removeItem(LOCAL_KEYS.SESSION);
  };

  const handleSignInWithCredentials = (
    username: string,
    password: string
  ): { ok: boolean; error?: string } => {
    const normalized = username.trim().toLowerCase();
    const matched = localOperators.find(
      (op) => op.username.toLowerCase() === normalized && op.password === password
    );
    if (!matched) {
      return { ok: false, error: 'ખોટું યુઝરનેમ / Gmail અથવા પાસવર્ડ! સાચી વિગત નાખો.' };
    }
    if (!matched.canGenerateBill) {
      return {
        ok: false,
        error: 'તમારા એકાઉન્ટનો બિલ એક્સેસ બંધ છે. એડમિનનો સંપર્ક કરો.',
      };
    }
    setCredentialUser(matched);
    sessionStorage.setItem(LOCAL_KEYS.SESSION, JSON.stringify({ username: matched.username }));
    showToast(`સ્વાગત છે ${matched.name}!`, 'success');
    return { ok: true };
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setCredentialUser(null);
    sessionStorage.removeItem(LOCAL_KEYS.SESSION);
    showToast('સફળતાપૂર્વક લોગઆઉટ થઈ ગયું', 'info');
  };

  // Save Shop Settings
  const handleSaveSettings = async (next: ShopSettings) => {
    const sanitized = sanitizeShopSettings(next);
    setSettings(sanitized);
    try {
      localStorage.setItem(LOCAL_KEYS.SETTINGS, JSON.stringify(sanitized));
    } catch {
      // ignore
    }

    if (authMode === 'google' && firebaseUser) {
      try {
        await setDoc(doc(db, 'settings', 'shop'), {
          ...sanitized,
          updatedByUid: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/shop');
      }
    }
    showToast('દુકાનની વિગત અને સેટિંગ્સ સેવ થઈ ગઈ!', 'success');
  };

  const handleToggleQuickServices = (hide: boolean) => {
    const next = sanitizeShopSettings({ ...settings, hideQuickServices: hide });
    setSettings(next);
    try {
      localStorage.setItem(LOCAL_KEYS.SETTINGS, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (authMode === 'google' && isAdmin && firebaseUser) {
      void setDoc(doc(db, 'settings', 'shop'), {
        ...next,
        updatedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'settings/shop'));
    }
  };

  const handleResetSettings = () => {
    setConfirmState({
      open: true,
      title: 'ડિફોલ્ટ લખાણ પાછું લાવો',
      message: 'શું તમે બિલના બધા લખાણ અને બેંક વિગતોને મૂળ સ્થિતિમાં લાવવા માંગો છો?',
      onConfirm: () => {
        setConfirmState((p) => ({ ...p, open: false }));
        void handleSaveSettings(DEFAULT_SETTINGS);
      },
    });
  };

  // Save / Update Bill
  const handleSaveBill = async () => {
    const custName = draft.custName.trim().slice(0, FIELD_LIMITS.custNameMax);
    if (!custName) {
      showToast('કૃપા કરીને ગ્રાહકનું નામ લખો!', 'error');
      return;
    }

    const validItems = sanitizeBillItems(draft.items);
    if (!validItems.length) {
      showToast('ઓછામાં ઓછી એક કામ / સેવાની વિગત ઉમેરો!', 'error');
      return;
    }

    const subtotal = validItems.reduce((sum, i) => sum + i.qty * i.rate, 0);
    const discount = Math.max(0, Number(draft.discount) || 0);
    const grandTotal = Math.max(0, subtotal - discount);
    const advance = Math.max(0, Number(draft.advance) || 0);
    const balance = Math.max(0, grandTotal - advance);
    const status = balance <= 0 ? 'paid' : 'pending';
    const billId = draft.editingId || `bill_${Date.now()}`;
    const billNo = (draft.billNo.trim() || getNextBillNumber(bills)).slice(
      0,
      FIELD_LIMITS.billNoMax
    );
    const validDate = sanitizeDate(draft.date);

    const billRecord: InvoiceBill = {
      id: billId,
      billNo,
      date: validDate,
      custName,
      custMobile: draft.custMobile.trim().slice(0, FIELD_LIMITS.mobileMax),
      custAddress: draft.custAddress.trim().slice(0, FIELD_LIMITS.custAddressMax),
      eventType: draft.eventType.trim().slice(0, FIELD_LIMITS.eventTypeMax),
      notes: draft.notes.trim().slice(0, FIELD_LIMITS.notesMax),
      operatorName: currentUserName.slice(0, FIELD_LIMITS.billOperatorNameMax),
      operatorEmail: (currentUserEmail || 'operator@kds.local').slice(
        0,
        FIELD_LIMITS.emailMax
      ),
      createdByUid: currentUserUid,
      paymentMode: (draft.paymentMode || 'રોકડ (Cash)').slice(
        0,
        FIELD_LIMITS.paymentModeMax
      ),
      subtotal,
      discount,
      grandTotal,
      advance,
      balance,
      status,
      items: validItems,
    };

    setSavingBill(true);
    try {
      if (authMode === 'google' && firebaseUser) {
        const billRef = doc(db, 'bills', billId);
        if (draft.editingId) {
          await updateDoc(billRef, {
            billNo: billRecord.billNo,
            date: billRecord.date,
            custName: billRecord.custName,
            custMobile: billRecord.custMobile,
            custAddress: billRecord.custAddress,
            eventType: billRecord.eventType,
            notes: billRecord.notes,
            operatorName: billRecord.operatorName,
            operatorEmail: billRecord.operatorEmail,
            paymentMode: billRecord.paymentMode,
            subtotal: billRecord.subtotal,
            discount: billRecord.discount,
            grandTotal: billRecord.grandTotal,
            advance: billRecord.advance,
            balance: billRecord.balance,
            status: billRecord.status,
            items: billRecord.items,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(billRef, {
            billNo: billRecord.billNo,
            date: billRecord.date,
            custName: billRecord.custName,
            custMobile: billRecord.custMobile,
            custAddress: billRecord.custAddress,
            eventType: billRecord.eventType,
            notes: billRecord.notes,
            operatorName: billRecord.operatorName,
            operatorEmail: firebaseUser.email?.toLowerCase() || billRecord.operatorEmail,
            createdByUid: firebaseUser.uid,
            paymentMode: billRecord.paymentMode,
            subtotal: billRecord.subtotal,
            discount: billRecord.discount,
            grandTotal: billRecord.grandTotal,
            advance: billRecord.advance,
            balance: billRecord.balance,
            status: billRecord.status,
            items: billRecord.items,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        setLocalBills((prev) => {
          const next = draft.editingId
            ? prev.map((b) => (b.id === draft.editingId ? billRecord : b))
            : [billRecord, ...prev];
          try {
            localStorage.setItem(LOCAL_KEYS.BILLS, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      setDraft((prev) => ({ ...prev, editingId: billId, billNo }));
      showToast(
        draft.editingId
          ? `બિલ #${billNo} અપડેટ થઈ ગયું!`
          : `બિલ #${billNo} સફળતાપૂર્વક સેવ થઈ ગયું!`,
        'success'
      );

      if (settings.gsheetUrl && settings.gsheetUrl.startsWith('http')) {
        void fetch(settings.gsheetUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formatBillForGSheetRow(billRecord)),
        }).catch(() => {});
      }
    } catch (err) {
      if (authMode === 'google') {
        handleFirestoreError(
          err,
          draft.editingId ? OperationType.UPDATE : OperationType.CREATE,
          `bills/${billId}`
        );
      } else {
        showToast('બિલ સેવ કરવામાં ભૂલ આવી!', 'error');
      }
    } finally {
      setSavingBill(false);
    }
  };

  const handleEditBill = (bill: InvoiceBill) => {
    setDraft({
      editingId: bill.id,
      billNo: bill.billNo,
      date: bill.date,
      custName: bill.custName,
      custMobile: bill.custMobile || '',
      custAddress: bill.custAddress || '',
      eventType: bill.eventType || '',
      notes: bill.notes || '',
      paymentMode: bill.paymentMode || 'રોકડ (Cash)',
      discount: bill.discount || 0,
      advance: bill.advance || 0,
      items:
        bill.items && bill.items.length
          ? bill.items
          : [{ id: `item_${Date.now()}`, desc: '', qty: 1, rate: 0 }],
    });
    setActiveTab('create');
    setMobileSubView('form');
    showToast(`બિલ #${bill.billNo} એડિટ કરવા માટે લોડ થયું`, 'info');
  };

  const handleDeleteBill = (bill: InvoiceBill) => {
    setConfirmState({
      open: true,
      title: 'બિલ ડિલીટ કરો',
      message: `શું તમે ખરેખર ગ્રાહક "${bill.custName}" નું બિલ #${bill.billNo} કાયમ માટે ડિલીટ કરવા માંગો છો?`,
      onConfirm: () => {
        setConfirmState((p) => ({ ...p, open: false }));
        void (async () => {
          if (authMode === 'google') {
            try {
              await deleteDoc(doc(db, 'bills', bill.id));
            } catch (err) {
              handleFirestoreError(err, OperationType.DELETE, `bills/${bill.id}`);
            }
          } else {
            setLocalBills((prev) => {
              const next = prev.filter((b) => b.id !== bill.id);
              localStorage.setItem(LOCAL_KEYS.BILLS, JSON.stringify(next));
              return next;
            });
          }
          if (draft.editingId === bill.id) {
            setDraft(createBlankDraft(bills.filter((b) => b.id !== bill.id)));
          }
          showToast(`બિલ #${bill.billNo} ડિલીટ કરવામાં આવ્યું`, 'success');
        })();
      },
    });
  };

  // Local Credential Operator Management (Secret Code 8756)
  const handleAddLocalOperator = (op: LocalCredentialOperator) => {
    setLocalOperators((prev) => [...prev, op]);
    showToast(`"${op.name}" (${op.username}) નું એકાઉન્ટ સુરક્ષિત રીતે બની ગયું!`, 'success');
  };

  const handleResetLocalOperatorPassword = (id: string, newPassword: string) => {
    setLocalOperators((prev) =>
      prev.map((o) => (o.id === id ? { ...o, password: newPassword } : o))
    );
    showToast('પાસવર્ડ સફળતાપૂર્વક રિસેટ થઈ ગયો!', 'success');
  };

  const handleToggleLocalOperatorAccess = (id: string) => {
    setLocalOperators((prev) =>
      prev.map((o) => (o.id === id ? { ...o, canGenerateBill: !o.canGenerateBill } : o))
    );
    showToast('ઓપરેટર એક્સેસ અપડેટ કરવામાં આવ્યો', 'info');
  };

  const handleDeleteLocalOperator = (id: string) => {
    setLocalOperators((prev) => prev.filter((o) => o.id !== id));
    showToast('યુઝર દૂર કરવામાં આવ્યા', 'info');
  };

  // Cloud Firestore Operator Management
  const handleAddCloudOperator = async (data: {
    email: string;
    name: string;
    role: string;
    canGenerateBill: boolean;
    isAdmin: boolean;
  }) => {
    if (!firebaseUser) return;
    const docId = emailToDocId(data.email);
    try {
      await setDoc(doc(db, 'operators', docId), {
        email: data.email.toLowerCase(),
        name: data.name.slice(0, FIELD_LIMITS.operatorNameMax),
        role: data.role.slice(0, FIELD_LIMITS.operatorRoleMax),
        canGenerateBill: data.canGenerateBill,
        isAdmin: data.isAdmin,
        addedByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`${data.email} ને Gmail એક્સેસ અપાયો!`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `operators/${docId}`);
    }
  };

  const handleToggleCloudOperatorAccess = async (op: AuthorizedOperator) => {
    try {
      await updateDoc(doc(db, 'operators', op.id), {
        canGenerateBill: !op.canGenerateBill,
        updatedAt: serverTimestamp(),
      });
      showToast('Gmail એક્સેસ અપડેટ થયો', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `operators/${op.id}`);
    }
  };

  const handleDeleteCloudOperator = async (op: AuthorizedOperator) => {
    try {
      await deleteDoc(doc(db, 'operators', op.id));
      showToast('Gmail ઓપરેટર દૂર કરવામાં આવ્યા', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `operators/${op.id}`);
    }
  };

  // Import & Restore
  const toSafeFirestoreBill = (
    b: Partial<InvoiceBill>,
    idx: number,
    uid: string,
    email: string
  ) => {
    const rawItems = sanitizeBillItems(Array.isArray(b.items) ? b.items : []);
    const items = rawItems.length
      ? rawItems
      : [{ id: `item_${Date.now()}_${idx}`, desc: 'સેવા / કામ', qty: 1, rate: Math.max(0, Number(b.grandTotal) || 0) }];
    const subtotal = Math.max(0, Number(b.subtotal) || items.reduce((s, i) => s + i.qty * i.rate, 0));
    const discount = Math.max(0, Number(b.discount) || 0);
    const grandTotal = Math.max(0, Number(b.grandTotal) || Math.max(0, subtotal - discount));
    const advance = Math.max(0, Number(b.advance) || 0);
    const balance = Math.max(0, Number(b.balance ?? Math.max(0, grandTotal - advance)));
    const status: 'paid' | 'pending' = b.status === 'paid' || balance <= 0 ? 'paid' : 'pending';
    const safeId = (b.id || `imp_${Date.now()}_${idx}`)
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 128) || `imp_${Date.now()}_${idx}`;

    return {
      safeId,
      payload: {
        billNo: (b.billNo || `${idx + 1}`).toString().trim().slice(0, FIELD_LIMITS.billNoMax) || `${idx + 1}`,
        date: sanitizeDate(b.date || ''),
        custName: (b.custName || 'ગ્રાહક').toString().trim().slice(0, FIELD_LIMITS.custNameMax) || 'ગ્રાહક',
        custMobile: (b.custMobile || '').toString().trim().slice(0, FIELD_LIMITS.mobileMax),
        custAddress: (b.custAddress || '').toString().trim().slice(0, FIELD_LIMITS.custAddressMax),
        eventType: (b.eventType || '').toString().trim().slice(0, FIELD_LIMITS.eventTypeMax),
        notes: (b.notes || '').toString().trim().slice(0, FIELD_LIMITS.notesMax),
        operatorName:
          (b.operatorName || currentUserName || 'ઓપરેટર')
            .toString()
            .trim()
            .slice(0, FIELD_LIMITS.billOperatorNameMax) || 'ઓપરેટર',
        operatorEmail: email.slice(0, FIELD_LIMITS.emailMax),
        createdByUid: uid,
        paymentMode:
          (b.paymentMode || 'રોકડ (Cash)')
            .toString()
            .trim()
            .slice(0, FIELD_LIMITS.paymentModeMax) || 'રોકડ (Cash)',
        subtotal,
        discount,
        grandTotal,
        advance,
        balance,
        status,
        items,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    };
  };

  const handleImportBills = (imported: Omit<InvoiceBill, 'createdAt' | 'updatedAt'>[]) => {
    setConfirmState({
      open: true,
      title: 'Excel / Google Sheet ડેટા ઇમ્પોર્ટ કરો',
      message: `આ ફાઈલમાંથી ${imported.length} બિલ મળ્યા છે. શું તમે તેને તમારા સેવ કરેલા બિલમાં ઉમેરવા માંગો છો?`,
      onConfirm: () => {
        setConfirmState((p) => ({ ...p, open: false }));
        void (async () => {
          if (authMode === 'google' && firebaseUser) {
            const callerEmail = (firebaseUser.email || '').toLowerCase();
            const batch = writeBatch(db);
            imported.slice(0, 50).forEach((b, idx) => {
              const { safeId, payload } = toSafeFirestoreBill(
                b,
                idx,
                firebaseUser.uid,
                callerEmail
              );
              batch.set(doc(db, 'bills', safeId), payload);
            });
            try {
              await batch.commit();
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, 'bills');
            }
          } else {
            setLocalBills((prev) => {
              const next = [...imported, ...prev];
              localStorage.setItem(LOCAL_KEYS.BILLS, JSON.stringify(next));
              return next;
            });
          }
          showToast(`${imported.length} બિલ સફળતાપૂર્વક ઇમ્પોર્ટ થઈ ગયા!`, 'success');
        })();
      },
    });
  };

  const handleRestoreBackup = (payload: { settings?: ShopSettings; bills: InvoiceBill[] }) => {
    setConfirmState({
      open: true,
      title: 'JSON બેકઅપ રિસ્ટોર કરો',
      message: `આ બેકઅપ ફાઈલમાં ${payload.bills.length} બિલ છે. શું તમે તેને રિસ્ટોર કરવા માંગો છો?`,
      onConfirm: () => {
        setConfirmState((p) => ({ ...p, open: false }));
        void (async () => {
          if (payload.settings) {
            await handleSaveSettings(payload.settings);
          }
          if (authMode === 'google' && firebaseUser) {
            const callerEmail = (firebaseUser.email || '').toLowerCase();
            const batch = writeBatch(db);
            payload.bills.slice(0, 50).forEach((b, idx) => {
              const { safeId, payload: billDoc } = toSafeFirestoreBill(
                b,
                idx,
                firebaseUser.uid,
                callerEmail
              );
              batch.set(doc(db, 'bills', safeId), billDoc);
            });
            try {
              await batch.commit();
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, 'bills');
            }
          } else {
            setLocalBills(payload.bills);
            localStorage.setItem(LOCAL_KEYS.BILLS, JSON.stringify(payload.bills));
          }
          showToast('બેકઅપ સફળતાપૂર્વક રિસ્ટોર થઈ ગયું!', 'success');
        })();
      },
    });
  };

  const operatorLabel = useMemo(
    () => `${currentUserName} (${currentUserEmail})`,
    [currentUserName, currentUserEmail]
  );

  // If not authenticated in either mode, render AuthGate
  if (!authMode) {
    return (
      <>
        <AuthGate
          firebaseUser={firebaseUser}
          authReady={authReady}
          isAuthorized={isGoogleAuthorized}
          checkingAuthDoc={checkingAuthDoc}
          onSignInWithGoogle={handleSignInWithGoogle}
          onSignInWithCredentials={handleSignInWithCredentials}
          onSignOut={handleSignOut}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Bar (Desktop 3-zone header + compact mobile top bar) */}
      {!settings.hidePortalHeader ? (
        <header className="bg-indigo-950 text-white sticky top-0 z-40 border-b border-indigo-900 no-print">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4 md:gap-8">
            {/* Zone 1: Brand Title */}
            <div className="flex items-center gap-2.5 shrink-0">
              <img
                src="/pwa-192x192.png"
                alt="KDS INVOICE"
                className="w-9 h-9 rounded-xl shadow-sm shrink-0"
                referrerPolicy="no-referrer"
              />
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-amber-300 whitespace-nowrap shrink-0">
                KDS INVOICE
              </span>
            </div>

            {/* Zone 2: Desktop Navigation Tabs */}
            <nav className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'create'
                    ? 'bg-amber-500 text-indigo-950'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>નવું બિલ બનાવો</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  activeTab === 'history'
                    ? 'bg-amber-500 text-indigo-950'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                <FolderOpen className="w-4 h-4" />
                <span>સેવ બિલ ({bills.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-amber-500 text-indigo-950'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>એડમિન પેનલ</span>
              </button>
            </nav>

            {/* Zone 3: Actions & User */}
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton compact />

              <button
                type="button"
                onClick={() => {
                  exportBillsToExcel(bills, currentUserEmail);
                  showToast('Google Sheet / Excel ફાઈલ ડાઉનલોડ થઈ ગઈ!', 'success');
                }}
                className="hidden sm:inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                title="Excel બેકઅપ ડાઉનલોડ કરો"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span className="hidden lg:inline">Excel બેકઅપ</span>
              </button>

              <div className="hidden lg:block text-right px-2 leading-tight">
                <p className="text-xs font-bold text-white truncate max-w-[140px]">
                  {currentUserName}
                </p>
                <p className="text-[10px] text-indigo-200 truncate max-w-[140px]">
                  {currentUserEmail}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-w-[40px] min-h-[40px] px-2.5 py-2 rounded-lg bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
                title="લોગઆઉટ કરો"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden xl:inline">લોગઆઉટ</span>
              </button>
            </div>
          </div>
        </header>
      ) : (
        <div className="fixed top-3 right-3 z-50 flex items-center gap-2 bg-indigo-950/95 text-white px-3.5 py-2 rounded-full shadow-lg border border-amber-400/40 backdrop-blur-sm no-print">
          <button
            type="button"
            onClick={() =>
              void handleSaveSettings({ ...settings, hidePortalHeader: false })
            }
            className="text-xs font-bold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>હેડર બતાવો</span>
          </button>
          <span className="text-white/30">|</span>
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className="text-xs font-semibold text-white hover:text-indigo-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>એડમિન</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6 pb-24 md:pb-8">
        {activeTab === 'create' && (
          <BillCreator
            draft={draft}
            onChangeDraft={setDraft}
            onResetForm={() => {
              setDraft(createBlankDraft(bills));
              showToast('નવું બિલ ફોર્મ તૈયાર છે', 'info');
            }}
            onSaveBill={handleSaveBill}
            settings={settings}
            operatorLabel={operatorLabel}
            saving={savingBill}
            onToast={showToast}
            mobileSubView={mobileSubView}
            onChangeMobileSubView={setMobileSubView}
            onToggleQuickServices={handleToggleQuickServices}
          />
        )}

        {activeTab === 'history' && (
          <BillsHistory
            bills={bills}
            currentUserEmail={currentUserEmail}
            currentUserUid={currentUserUid}
            isAdmin={isAdmin}
            onEditBill={handleEditBill}
            onDeleteBill={handleDeleteBill}
            onCreateNew={() => {
              setDraft(createBlankDraft(bills));
              setActiveTab('create');
              setMobileSubView('form');
            }}
            onToast={showToast}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanel
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onResetSettings={handleResetSettings}
            isAdmin={isAdmin}
            authMode={authMode}
            currentUserEmail={currentUserEmail}
            currentUserName={currentUserName}
            currentUserUid={currentUserUid}
            cloudOperators={cloudOperators}
            onAddCloudOperator={handleAddCloudOperator}
            onToggleCloudOperatorAccess={handleToggleCloudOperatorAccess}
            onDeleteCloudOperator={handleDeleteCloudOperator}
            localOperators={localOperators}
            onAddLocalOperator={handleAddLocalOperator}
            onResetLocalOperatorPassword={handleResetLocalOperatorPassword}
            onToggleLocalOperatorAccess={handleToggleLocalOperatorAccess}
            onDeleteLocalOperator={handleDeleteLocalOperator}
            bills={bills}
            onImportBills={handleImportBills}
            onRestoreBackup={handleRestoreBackup}
            onConnectGoogleCloud={handleSignInWithGoogle}
            onToast={showToast}
          />
        )}
      </main>

      {/* Desktop Footer */}
      {!settings.hidePortalFooter && (
        <footer className="hidden md:block bg-slate-900 text-slate-300 text-xs py-3 px-4 border-t border-slate-800 no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              © {settings.shopName} — {settings.address}
            </span>
            <span className="text-slate-400">
              KDS INVOICE · {authMode === 'google' ? 'Gmail ક્લાઉડ સિંક' : 'લોકલ એપ મોડ'}
            </span>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation Bar (Thumb-Zone Ergonomics) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print">
        <div className="grid grid-cols-3 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`flex flex-col items-center justify-center h-full gap-1 cursor-pointer ${
              activeTab === 'create' ? 'text-indigo-950 font-bold' : 'text-slate-500'
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[11px] tracking-tight">નવું બિલ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center justify-center h-full gap-1 cursor-pointer ${
              activeTab === 'history' ? 'text-indigo-950 font-bold' : 'text-slate-500'
            }`}
          >
            <FolderOpen className="w-5 h-5" />
            <span className="text-[11px] tracking-tight tabular-nums">
              સેવ બિલ ({bills.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`flex flex-col items-center justify-center h-full gap-1 cursor-pointer ${
              activeTab === 'admin' ? 'text-indigo-950 font-bold' : 'text-slate-500'
            }`}
          >
            <SlidersHorizontal className="w-5 h-5" />
            <span className="text-[11px] tracking-tight">એડમિન</span>
          </button>
        </div>
      </nav>

      {/* Toasts */}
      <div className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
              t.type === 'success'
                ? 'bg-emerald-800 text-white border-emerald-600'
                : t.type === 'error'
                  ? 'bg-red-700 text-white border-red-500'
                  : 'bg-indigo-950 text-white border-indigo-700'
            }`}
          >
            {t.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            ) : t.type === 'error' ? (
              <XCircle className="w-4 h-4 text-red-200 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      <OfflineIndicator />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((p) => ({ ...p, open: false }))}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PortalWorkspace />
    </ErrorBoundary>
  );
}
