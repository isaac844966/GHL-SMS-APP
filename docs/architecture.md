# Backend Architecture

The backend is designed as a secure, multi-tenant system aligned with
GoHighLevel's Agency → Location model.

## Core Entities
- **Agency**: Represents a GoHighLevel Agency installation
- **Location**: Represents a GHL sub-account
- **Wallet**: Stores SMS credits per location
- **SmsMessage**: Logs every outgoing and incoming SMS
- **Payment**: Tracks Paystack top-ups
- **AuditLog**: Immutable system activity logs

## High-Level Flow

GoHighLevel → Webhook → Node.js Backend → SMS Provider  
                        ↓
                     Billing Engine
                        ↓
                    PostgreSQL
