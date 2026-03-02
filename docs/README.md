# PMTS — Product Management & Ticketing System

## Design Documentation Index

| # | Document | Description |
|---|---|---|
| 1 | [01-PRD.md](./01-PRD.md) | Product Requirements Document — goals, scope, MVP vs Phase-2, tech stack, constraints |
| 2 | [02-roles-and-auth.md](./02-roles-and-auth.md) | User roles, permission matrix, Firebase Auth approach, security rules |
| 3 | [03-workflows.md](./03-workflows.md) | End-to-end workflows for WhatsApp, Email, Phone, Walk-in; status transitions |
| 4 | [04-data-model.md](./04-data-model.md) | Firestore collections, document structures, indexes, data lifecycle |
| 5 | [05-dashboards-reports.md](./05-dashboards-reports.md) | Dashboard views, report definitions, filters, export |
| 6 | [06-ui-screens.md](./06-ui-screens.md) | Screen inventory, wireframes, UI behaviors, keyboard shortcuts, design system |
| 7 | [07-whatsapp-integration.md](./07-whatsapp-integration.md) | Meta Cloud API setup, webhook flow, templates, opt-in, duplicate prevention |
| 8 | [08-print-formats.md](./08-print-formats.md) | Goods Receipt & Delivery Note (A5), layouts, CSS, print rules |
| 9 | [09-sla-aging.md](./09-sla-aging.md) | SLA matrix, aging color bands, escalation rules, pause logic |
| 10 | [10-risks-edge-cases.md](./10-risks-edge-cases.md) | Risks, edge cases, open questions, dependencies, immediate actions |

---

## Quick Start

```bash
# The project is a Firebase Hosting + Cloud Functions app
# Firebase project: pmts-cc9a5
# GitHub repo: pmts1988service/PMTS_Project

firebase use pmts-cc9a5
firebase serve          # Local dev
firebase deploy         # Deploy to production
```

## Architecture

```
Browser (HTML/CSS/JS)
    │
    ├── Firebase Hosting (static files)
    ├── Firebase Auth (email/password)
    ├── Cloud Firestore (database)
    ├── Firebase Storage (attachments)
    └── Cloud Functions (Node.js)
            ├── WhatsApp webhook handler
            ├── Ticket number generator
            ├── SLA checker (scheduled)
            ├── User management (admin SDK)
            └── WhatsApp message sender
```
