# Full Project Documentation

## GHL SMS For Nigerians – Step-by-Step Build Guide

This document explains **exactly how to build the project from scratch**, including architecture, flows, and responsibilities of each module.

This can be safely used as input for **AI coding assistants**.

---

## 1. Project Goal

Build a **secure, auditable SMS billing system** for Nigerian businesses using GoHighLevel, where:

* Each **Location (sub-account)** has its own wallet
* SMS usage deducts from wallet
* Payments are handled via **Paystack**
* All actions are logged for audits
* Admins can monitor everything

-------

## 2. Core Concepts

### Tenancy Model

```
Agency (GHL)
 └── Location (Sub-account)
      ├── Wallet
      ├── SMS Messages
      ├── Payments
      └── Audit Logs

```

Each **Location is fully isolated**.

---

## 3. Authentication & Installation (GHL OAuth)

### Step-by-Step

1. User installs app from GHL Marketplace
2. GHL redirects to `/api/auth/ghl/install`
3. User authorizes access
4. GHL calls `/api/auth/ghl/callback`
5. App:

   * Encrypts tokens
   * Creates `Agency` record
   * Syncs Locations
   * Creates wallet for each location
6. Log `OAUTH_INSTALL` in AuditLog

---

## 4. Database Setup (Prisma)

### Steps

1. Configure PostgreSQL
2. Add `.env`:

   ```
   DATABASE_URL=postgresql://...
   ```
3. Run:

   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```

---

## 5. Encryption Strategy (Option A)

### Rules

* All sensitive requests are encrypted
* AES-256-GCM
* Includes:

  * IV
  * Auth tag
  * Timestamp (replay protection)

### Used In

* SMS send requests
* Wallet operations
* Admin actions

---

## 6. SMS Sending Flow (Termii)

### Flow

1. Client sends encrypted request → `/api/sms/send`
2. Server decrypts payload
3. Validate:

   * Location active
   * Wallet balance sufficient
4. Send SMS via Termii
5. Save `SmsMessage` with status `QUEUED`
6. Debit wallet
7. Create `WalletTransaction`
8. Write `AuditLog`

---

## 7. Delivery Reports (Termii Webhook)

### Flow

1. Termii calls `/api/sms/webhook`
2. Verify webhook signature
3. Update `SmsMessage.status`
4. Log delivery result in AuditLog

---

## 8. Wallet System

### Rules

* Wallet balance is integer (kobo or units)
* Cannot go negative
* Cannot be edited manually
* All changes must create `WalletTransaction`

---

## 9. Payments (Paystack)

### Top-Up Flow

1. User initiates top-up
2. `/api/payments/init` creates Paystack transaction
3. User completes payment
4. Paystack sends webhook
5. Webhook verified
6. Payment marked SUCCESS
7. Wallet credited
8. AuditLog written

---

## 10. Admin System

### Admin Capabilities

* View agencies & locations
* Monitor SMS usage
* View wallets & balances
* Investigate abuse
* Handle disputes

### Admin Rules

* Role-based access
* Every action logged
* No silent changes

---

## 11. Audit Logging

### What Must Be Logged

* SMS sent / failed
* Wallet debits / credits
* Payments
* OAuth install/uninstall
* Admin actions

Audit logs are **append-only and immutable**.

---

## 12. Error Handling & Reliability

* Idempotent payment processing
* Retries for SMS failures
* Transactional DB updates
* Graceful provider downtime handling

---

## 13. Deployment

### Steps

1. Deploy Next.js app
2. Set environment variables
3. Run Prisma migrations
4. Register webhook URLs:

   * Paystack
   * Termii
5. Submit app to GHL Marketplace

---

## 14. Success Criteria

The system is complete when:

✅ SMS sends successfully
✅ Wallet deducts correctly
✅ Payments credit wallets
✅ Admins can audit everything
✅ No plaintext secrets exist

---


