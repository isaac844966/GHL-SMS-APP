
````markdown
# 📘 Database Documentation

## GHL SMS For Nigerians – Backend

### ER Diagram (Mermaid)

```mermaid
erDiagram
    Agency ||--o{ Location : owns
    Location ||--o{ SmsMessage : logs
    Location ||--o{ Wallet : has
    Wallet ||--o{ WalletTransaction : records
    Location ||--o{ Payment : receives
    Location ||--o{ AuditLog : tracks
````

---

## 1. Overview

The database is designed to support a **multi-tenant, secure, auditable SMS billing system** built on top of GoHighLevel’s **Agency → Location** model.

### Core Principles

* **Strict isolation per location (sub-account)**
* **Wallet-based billing**
* **Full SMS traceability**
* **Immutable audit logs**
* **Paystack-backed payments**
* **Encrypted secrets & tokens**

The database is the **single source of truth** for:

* Billing
* SMS usage
* Payments
* Compliance & audits

---

## 2. High-Level Entity Relationships

```
Agency
 └── Location
      ├── Wallet
      │    └── WalletTransaction
      ├── SmsMessage
      ├── Payment
      └── AuditLog
```

Each **Location** (GHL sub-account) operates independently:

* Its own wallet
* Its own SMS history
* Its own payments
* Its own audit trail

---

## 3. Agency

### Purpose

Represents a **GoHighLevel Agency** that installs the app.

### Responsibilities

* Stores encrypted OAuth credentials
* Owns multiple locations (sub-accounts)
* Serves as the top-level tenant boundary

### Key Fields

| Field                   | Description                        |
| ----------------------- | ---------------------------------- |
| `ghlAgencyId`           | Unique ID from GoHighLevel         |
| `encryptedAccessToken`  | AES-encrypted GHL access token     |
| `encryptedRefreshToken` | AES-encrypted refresh token        |
| `locations`             | All sub-accounts under this agency |

### Relationships

* **One Agency → Many Locations**

### Notes

* Tokens are **never stored in plaintext**
* Used only for GHL API calls

---

## 4. Location (Sub-Account)

### Purpose

Represents a **GoHighLevel Location (Sub-account)**.

This is the **core billing and SMS boundary**.

### Responsibilities

* Owns SMS number
* Owns wallet
* Sends and receives SMS
* Pays for usage
* Has isolated audit logs

### Key Fields

| Field           | Description                             |
| --------------- | --------------------------------------- |
| `ghlLocationId` | Unique ID from GoHighLevel              |
| `phoneNumber`   | Nigerian local number (+234)            |
| `smsProvider`   | Provider used (Termii, Sendchamp, etc.) |
| `isActive`      | Soft-disable flag                       |

### Relationships

* **One Location → One Wallet**
* **One Location → Many SmsMessages**
* **One Location → Many Payments**
* **One Location → Many AuditLogs**

### Notes

* Billing and limits are enforced **at location level**
* Deactivating a location stops SMS immediately

---

## 5. Wallet

### Purpose

Stores **SMS credits** for a location.

### Design Decisions

* Balance is stored as an integer
* Represents **kobo or SMS units**
* Wallet never goes negative

### Key Fields

| Field        | Description     |
| ------------ | --------------- |
| `balance`    | Current balance |
| `currency`   | NGN             |
| `locationId` | Owner           |

### Relationships

* **One Wallet → Many WalletTransactions**

### Rules

* Wallet updates **must be transactional**
* Wallet balance cannot be manually edited
* Every change must have a transaction record

---

## 6. WalletTransaction

### Purpose

Immutable ledger of **all wallet movements**.

### Why It Exists

* Financial accountability
* Dispute resolution
* Audits
* Reconciliation

### Key Fields

| Field          | Description               |
| -------------- | ------------------------- |
| `type`         | DEBIT or CREDIT           |
| `amount`       | Amount changed            |
| `reason`       | sms_send, topup, refund   |
| `balanceAfter` | Balance after transaction |

### Relationships

* **Many Transactions → One Wallet**

### Rules

* Never updated or deleted
* Always append-only
* Generated automatically by backend logic

---

## 7. SmsMessage

### Purpose

Tracks **every SMS**, both incoming and outgoing.

### Why This Table Is Critical

* Billing
* Delivery tracking
* User history
* Admin oversight
* Abuse detection

### Key Fields

| Field               | Description                     |
| ------------------- | ------------------------------- |
| `direction`         | INCOMING or OUTGOING            |
| `status`            | QUEUED, SENT, DELIVERED, FAILED |
| `cost`              | SMS cost charged                |
| `providerMessageId` | Reference from SMS provider     |

### Relationships

* **Many SmsMessages → One Location**

### Notes

* Incoming messages are **not billed**
* Outgoing messages always create wallet debits
* Message content is stored for audit purposes

---

## 8. Payment (Paystack)

### Purpose

Tracks **wallet top-ups** via Paystack.

### Payment Flow

1. User initiates top-up
2. Paystack transaction created
3. Payment verified
4. Wallet credited
5. Payment logged

### Key Fields

| Field         | Description                   |
| ------------- | ----------------------------- |
| `paystackRef` | Unique Paystack reference     |
| `status`      | PENDING, SUCCESS, FAILED      |
| `rawResponse` | Full Paystack webhook payload |

### Relationships

* **Many Payments → One Location**

### Rules

* Wallet is credited **only after SUCCESS**
* Paystack reference is unique
* Failed payments never affect wallet

---

## 9. AuditLog

### Purpose

Provides a **tamper-proof system activity log**.

### What Is Logged

* SMS sent / failed
* Wallet debits & credits
* Payments
* OAuth installs & uninstalls
* Admin actions

### Key Fields

| Field         | Description                |
| ------------- | -------------------------- |
| `action`      | Enum-based action type     |
| `description` | Human-readable explanation |
| `metadata`    | JSON context               |

### Relationships

* **AuditLog → Optional Location**

### Rules

* Append-only
* Never editable
* Used for compliance and investigations

---

## 10. AdminUser

### Purpose

Allows **internal admin access** for Total Reach staff.

### Roles

* `SUPER_ADMIN`
* `SUPPORT`
* `FINANCE`

### Responsibilities

* Monitor SMS usage
* Investigate abuse
* Handle billing issues
* Perform manual interventions (logged)

### Notes

* Passwords are hashed (bcrypt/argon2)
* Every admin action creates an AuditLog entry

---

## 11. Security Considerations

### Encryption

* OAuth tokens encrypted at rest
* Provider secrets encrypted
* API payloads encrypted (AES-256-GCM)

### Data Integrity

* Transactions used for billing
* Idempotency keys for payments
* Signature verification on webhooks

---

## 12. Scalability Considerations

* Supports thousands of agencies
* Millions of SMS records
* Horizontal scaling ready
* Provider-agnostic SMS routing

---

## 13. Summary

This database design ensures:

✅ Financial accuracy
✅ Regulatory auditability
✅ GHL compliance
✅ Nigerian payment support
✅ Enterprise-grade security

It is designed to support **real money, real traffic, and real audits**.

````


