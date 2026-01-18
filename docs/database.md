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

## ✅ Design Summary

* **No duplicated data**
* **One SMS table for everything**
* **Clear ownership hierarchy**
* **Strong audit & financial integrity**
* **Easy provider sync (Termii History API)**

---

## 🧠 AI Instruction Hint

When instructing AI:

> “Use the ER diagrams in database.md to understand ownership, billing, and message flow.
> Never create a separate bulk SMS table. Use SmsMessage with bulkId instead.”

---

**ER Diagram Status:** Final
**Compatible With:** GitHub, Mermaid, AI agents
**Last Updated:** December 2025
