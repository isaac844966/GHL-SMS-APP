## 📊 Entity Relationship (ER) Diagrams

This section visualizes how all database entities relate to each other.

The diagrams use **Mermaid ER syntax**, which is supported by GitHub Markdown.

---

## 🧱 High-Level System ER Diagram

```mermaid
erDiagram
    Agency ||--o{ Location : owns
    Location ||--|| Wallet : has
    Wallet ||--o{ WalletTransaction : records

    Location ||--o{ SmsMessage : sends
    Location ||--o{ SenderId : registers
    SenderId ||--o{ SmsMessage : used_by

    Location ||--o{ Payment : funds
    Location ||--o{ WebhookLog : receives
    Location ||--o{ AuditLog : logs

    AdminUser ||--o{ AuditLog : performs
```

---

## 🏢 Agency → Location Structure

```mermaid
erDiagram
    Agency {
        String id
        String ghlAgencyId
        String name
    }

    Location {
        String id
        String ghlLocationId
        String name
        String phoneNumber
        Boolean isActive
    }

    Agency ||--o{ Location : has
```

**Explanation**

* One **Agency** can manage multiple **Locations**
* Each **Location** is a GoHighLevel sub-account

---

## 💰 Wallet & Transactions

```mermaid
erDiagram
    Location ||--|| Wallet : owns
    Wallet ||--o{ WalletTransaction : logs

    Wallet {
        String id
        Int balance
        String currency
    }

    WalletTransaction {
        String id
        Int amount
        WalletTransactionType type
        Int balanceAfter
    }
```

**Explanation**

* Every location has exactly **one wallet**
* Every credit or debit creates a **wallet transaction**
* Wallet transactions are **immutable**

---

## ✉️ SMS Messaging (Single & Bulk)

```mermaid
erDiagram
    Location ||--o{ SmsMessage : sends
    SenderId ||--o{ SmsMessage : signs

    SmsMessage {
        String id
        String to
        String from
        String message
        SmsStatus status
        Boolean isBulk
        String bulkId
        Int cost
    }
```

**Explanation**

* **Single SMS** → `isBulk = false`
* **Bulk SMS** → `isBulk = true`, shared `bulkId`
* One row per **recipient**
* No separate bulk table needed

---

## 🏷 Sender ID Management

```mermaid
erDiagram
    Location ||--o{ SenderId : requests
    SenderId ||--o{ SmsMessage : used_in

    SenderId {
        String senderId
        SenderIdStatus status
        Boolean isActive
    }
```

**Explanation**

* Sender IDs belong to a **location**
* Approval is required before usage
* One sender ID can be used for many messages

---

## 💳 Payments (Paystack)

```mermaid
erDiagram
    Location ||--o{ Payment : makes

    Payment {
        String paystackRef
        Int amount
        PaymentStatus status
    }
```

**Explanation**

* Payments fund the wallet
* Wallet credits are created **after successful payment**

---

## 🔔 Webhooks & Auditing

```mermaid
erDiagram
    Location ||--o{ WebhookLog : receives
    Location ||--o{ AuditLog : generates
    AdminUser ||--o{ AuditLog : performs

    WebhookLog {
        String event
        Boolean processed
    }

    AuditLog {
        AuditAction action
        String description
    }
```

**Explanation**

* Webhooks store **raw provider callbacks**
* Audit logs track **every sensitive action**
* Admin actions are fully traceable

---

## 🔄 Data Flow Diagrams (DFD)

This section explains **how data moves through the system** during key operations such as SMS sending, wallet funding, sender ID approval, and webhook processing.

The diagrams use **Mermaid flowchart syntax**, supported by GitHub.

---

## 🌐 DFD Level 0 – System Context Diagram

```mermaid
flowchart LR
    GHL[GoHighLevel]
    APP[GHL SMS App]
    TERMII[Termii API]
    PAYSTACK[Paystack]
    ADMIN[Admin User]

    GHL -->|OAuth Install / Requests| APP
    APP -->|SMS Requests| TERMII
    TERMII -->|Delivery Reports / Webhooks| APP
    APP -->|Payment Init| PAYSTACK
    PAYSTACK -->|Webhook| APP
    ADMIN -->|Moderation & Support| APP
```

**Explanation**

* External systems interact **only through the app**
* The app is the **single source of truth**
* No direct provider-to-provider communication

---

## ✉️ DFD Level 1 – Send SMS (Single & Bulk)

```mermaid
flowchart TD
    UI[Dashboard / API]
    API[SMS API]
    WALLET[Wallet]
    DB[(Database)]
    TERMII[Termii API]

    UI -->|Send SMS| API
    API -->|Check Balance| WALLET
    WALLET -->|Sufficient?| API

    API -->|Debit Wallet| DB
    API -->|Create SmsMessage rows| DB
    API -->|Send SMS| TERMII

    TERMII -->|Provider Response| API
    API -->|Update Status| DB
```

**Key Rules**

* One `SmsMessage` per **recipient**
* Bulk SMS = multiple rows with same `bulkId`
* Wallet debit happens **before provider send**
* Failed provider calls trigger wallet **refund logic**

---

## 📦 DFD Level 2 – Bulk SMS Breakdown

```mermaid
flowchart TD
    BULK_REQ[Bulk SMS Request]
    LOOP[Loop Recipients]
    SMS_ROW[SmsMessage Row]
    TERMII[Termii API]

    BULK_REQ --> LOOP
    LOOP --> SMS_ROW
    SMS_ROW --> TERMII
```

**Explanation**

* No bulk table
* Each recipient is processed independently
* Partial success is supported

---

## 💰 DFD Level 1 – Wallet Funding (Paystack)

```mermaid
flowchart TD
    UI[Dashboard]
    API[Payment API]
    PAYSTACK[Paystack]
    DB[(Database)]
    WALLET[Wallet]

    UI -->|Initiate Top-up| API
    API -->|Create Payment| DB
    API -->|Redirect| PAYSTACK

    PAYSTACK -->|Webhook| API
    API -->|Verify Signature| API
    API -->|Update Payment| DB
    API -->|Credit Wallet| WALLET
    API -->|Log Transaction| DB
```

**Key Rules**

* Wallet is credited **only via webhook**
* Webhook is verified cryptographically
* Duplicate webhooks are ignored (idempotent)

---

## 🏷 DFD Level 1 – Sender ID Request & Approval

```mermaid
flowchart TD
    UI[Dashboard]
    API[Sender ID API]
    DB[(Database)]
    TERMII[Termii API]
    ADMIN[Admin]

    UI -->|Request Sender ID| API
    API -->|Save as PENDING| DB
    API -->|Submit Request| TERMII

    TERMII -->|Approval/Reject| API
    API -->|Update Status| DB

    ADMIN -->|Manual Override| API
    API -->|Audit Log| DB
```

**Explanation**

* Sender IDs start as `PENDING`
* Status syncs from Termii
* Admins can manually intervene if required

---

## 🔔 DFD Level 1 – Webhook Processing (Termii)

```mermaid
flowchart TD
    TERMII[Termii]
    API[Webhook API]
    DB[(Database)]
    SMS[SmsMessage]

    TERMII -->|Delivery Report| API
    API -->|Store Raw Payload| DB
    API -->|Update Status| SMS
    API -->|Create Audit Log| DB
```

**Key Rules**

* Webhooks are **append-only**
* Processing is idempotent
* Raw payloads are never discarded

---

## 🧾 DFD Level 1 – Audit Logging

```mermaid
flowchart TD
    ACTION[System Action]
    API[Audit Service]
    DB[(AuditLog)]

    ACTION --> API
    API --> DB
```

**Tracked Events**

* SMS sent / failed
* Wallet debit / credit
* Payment success / failure
* OAuth install / uninstall
* Sender ID lifecycle
* Admin actions

---

## 🧠 AI Implementation Notes

When instructing AI:

> “Follow the DFDs in database.md.
> Wallet debits must occur before SMS sending.
> All SMS, including bulk, must be stored as SmsMessage rows.
> Never credit wallets directly without Paystack webhook confirmation.”

---

## ✅ DFD Design Guarantees

* Strong financial integrity
* No silent failures
* Full traceability
* Provider-agnostic architecture
* AI-safe execution paths

---

**DFD Status:** Complete
**Last Updated:** December 2025
**Compatible With:** GitHub Mermaid, AI Agents
