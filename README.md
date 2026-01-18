# GHL SMS For Nigerians 🇳🇬

A **Nigeria-focused SMS billing and delivery app** built for the **GoHighLevel (GHL) Marketplace**.
This application allows agencies and sub-accounts to send SMS using **approved Nigerian Sender IDs**, manage **wallet-based billing**, top up via **Paystack**, and maintain **full audit trails** for compliance and reconciliation.

Built by **Total Reach**.

---

## 🚀 What This App Does

* Enables **SMS sending using approved Nigerian Sender IDs**
* Integrates natively with **GoHighLevel Agencies & Locations**
* Operates as a **Custom Conversation Provider** inside GHL
* Automatically onboards **Sender IDs per sub-account**
* Charges users via a **wallet system (NGN)**
* Supports **Paystack wallet top-ups**
* Uses **Termii** as the SMS infrastructure provider
* Maintains **full billing, audit, and message logs**
* Built with **Next.js + Prisma + PostgreSQL**

---

## ✉️ Sender ID Support (Per Account)

Each **GHL Location (Sub-account)** gets its **own Sender ID**.

### How It Works

* Every sub-account can register a **unique Sender ID**
* Sender IDs are **automatically submitted to Termii**
* Approval is handled by Nigerian mobile networks
* Only **approved Sender IDs** are used for SMS delivery
* Sender IDs are **strictly isolated per Location**

This ensures:

* Higher deliverability
* Brand consistency
* Full NCC compliance
* Zero sender ID sharing between tenants

---

## 🔄 Automated Sender ID Workflow

1. **Installation**

   * User installs the app on a GHL sub-account

2. **Onboarding**

   * User submits:

     * Desired Sender ID
     * Business name

3. **Registration**

   * Backend calls Termii Sender ID API
   * Request is stored in the database

4. **Approval Sync**

   * Status is polled or updated via webhook
   * Once approved, Sender ID becomes active

5. **Routing**

   * All outgoing SMS from that Location use the approved Sender ID

---

## 🏗 High-Level Architecture

```
GoHighLevel Marketplace
        │
        │ OAuth App Installation (Location ID)
        ▼
Next.js App (Multi-Tenant)
 ├── API Routes (Backend)
 │    ├── OAuth (GHL)
 │    ├── SMS Management (Conversation Provider)
 │    ├── Sender ID Onboarding (Termii)
 │    ├── Wallet & Billing
 │    ├── Paystack Webhooks
 │    └── Audit Logs
 │
 ├── Prisma ORM
 │
 ├── PostgreSQL (Isolated by Location ID)
 │
 ├── Termii (SMS Infrastructure)
 │
 └── Paystack (Payments)
```

---

## 🧱 Tech Stack

| Layer        | Technology                    |
| ------------ | ----------------------------- |
| Framework    | Next.js 15 (App Router)       |
| Backend APIs | Next.js Route Handlers        |
| Database     | PostgreSQL                    |
| ORM          | Prisma                        |
| Payments     | Paystack                      |
| SMS Provider | Termii                        |
| Encryption   | AES-256-GCM                   |
| Auth         | GoHighLevel OAuth 2.0         |
| Hosting      | Vercel / Node-compatible host |

---

## 📂 Project Structure

```
ghl-sms-for-nigerians/
├── app/
│   ├── api/
│   │   ├── auth/ghl/           # GHL OAuth handshake
│   │   ├── sms/                # GHL Conversation Provider hooks
│   │   ├── sender-id/          # Termii Sender ID automation
│   │   ├── wallet/             # Billing & balance management
│   │   ├── payments/webhook/   # Paystack verification
│   │   └── audit/              # System audit logs
│   └── dashboard/              # Wallet, sender ID & logs UI
├── prisma/
│   └── schema.prisma           # Multi-tenant data models
├── lib/
│   ├── prisma.ts
│   ├── encryption.ts
│   ├── termii.ts
│   ├── paystack.ts
│   ├── ghl.ts
│   └── audit.ts
├── docs/
│   ├── database.md
│   └── full-project-documentation.md
├── .env
└── README.md
```

---

## 🔐 Security & Compliance

* OAuth tokens encrypted at rest
* Encrypted API keys and secrets
* Verified Paystack webhooks
* Append-only financial ledger
* Tenant isolation by `ghlLocationId`
* Nigerian DND and NCC compliance
* Sender ID approval enforcement

---

## 📘 Documentation

* **Database Design:** `docs/database.md`
* **Full Project Documentation:** `docs/full-project-documentation.md`

---

## 🏁 Development Status

🚧 In active development
🎯 Target: **GoHighLevel Marketplace approval**

---

## 📄 License

Private – Property of **Total Reach**. All rights reserved.
