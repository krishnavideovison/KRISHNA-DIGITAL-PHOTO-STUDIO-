# Security Specification — KDS INVOICE

## 1. Data Invariants
1. **Verified Gmail Identity Only**: Every read and write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Owner / Admin Authority**: Only the bootstrapped owner (`krishnavideovison@gmail.com`) or an active `operators/{operatorId}` document with `isAdmin == true && canGenerateBill == true` can manage shop settings, add/remove/toggle Gmail operators, or delete any bill.
3. **Authorized Gmail Operator Gate**: Only active operators (`operators/{callerOperatorId}` with `canGenerateBill == true`) or admins can read `settings/shop` and create/read/update `bills/{billId}`.
4. **PII Isolation**: The `operators` collection contains personal Gmail addresses and names. Non-admin users can ONLY `get` their own `operators/{callerOperatorId}` document to verify authorization; `list` on `operators` is strictly restricted to admins.
5. **Immutable Audit & Strict Timestamps**: `createdByUid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Bounded Payloads**: All strings enforce exact `.size()` bounds matching `firebase-blueprint.json`, and `bills.items` is bounded (`1 <= size <= 50`) with map key/type validation.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read on `/bills/bill_1` -> Denied (default-deny + auth gate).
2. Unverified email user (`email_verified: false`) attempting to spoof `krishnavideovison@gmail.com` -> Denied (`email_verified == true` required).
3. Signed-in random Gmail user (`stranger@gmail.com`) not listed in `/operators` attempting to read `/bills` -> Denied (`isAuthorizedOperator()` false).
4. Signed-in non-admin operator attempting `list` on `/operators` to scrape operator Gmail addresses -> Denied (`list` requires `isAdmin()`).
5. Non-admin operator attempting to elevate own `isAdmin: true` in `/operators/{selfId}` -> Denied (only `isAdmin()` can write `/operators`).
6. Non-admin operator attempting to write `/settings/shop` -> Denied (`isAdmin()` required).
7. Operator creating a bill with spoofed `createdByUid` != `request.auth.uid` -> Denied (`incoming().createdByUid == request.auth.uid`).
8. Operator creating a bill with a ghost field (`isVerified: true`) -> Denied (`keys().hasOnly(...)`).
9. Operator updating a bill and mutating `createdAt` or `createdByUid` -> Denied (immutable checks + `affectedKeys().hasOnly(...)`).
10. Operator submitting a 200KB string in `custName` or `notes` -> Denied (`size() <= 120` / `<= 500`).
11. Operator submitting an invalid `billId` (`../../admin`) -> Denied (`isValidId(billId)` regex guard).
12. Operator submitting >50 line items in `bills.items` -> Denied (`items.size() <= 50`).
