# ValidShield — Enterprise Zero-Trust Document Security Platform

> **"Your Data. Your Infrastructure. Your Rules."**

ValidShield is a full-stack enterprise Zero-Trust document security management platform built with React, Vite, Tailwind CSS, Express.js, and MongoDB Atlas / Mongoose. It implements role-isolated portals (**Super Admin**, **Admin**, **User**), real-time backend authorization on every document request, immediate access revocation, MFA (Google Authenticator TOTP + WebAuthn/FIDO2 passkeys), Ed25519 document signing, tamper-evident hash-chained audit logging, encrypted backups, and enterprise security policies.

---

## Architecture & Project Structure

```text
validshiled/
├── backend/
│   ├── config/          # Environment and MongoDB connection setup
│   ├── controllers/     # Auth, Users, Documents, Audit, Settings, Dashboard, Enterprise
│   ├── middleware/      # Zero-Trust auth, RBAC, CSRF, rate limiting, Zod validation
│   ├── models/          # 15 Mongoose schemas (User, Document, Share, AuditLog, etc.)
│   ├── routes/          # Modular Express API routes
│   ├── scripts/         # Seed script for initial organization, users, and samples
│   ├── services/        # Audit hash chain, private storage, access engine, policies
│   ├── storage/         # Private non-web-accessible document & backup storage
│   ├── tests/           # Automated Vitest + Supertest security suite
│   ├── utils/           # AES-256-GCM encryption, SHA-256, HMAC helpers
│   ├── app.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable enterprise design system UI primitives
│   │   ├── context/     # AuthContext (HTTP-only + CSRF) and ToastContext
│   │   ├── layouts/     # Role-gated PortalLayout with Navy sidebar
│   │   ├── pages/       # Public, Dashboards, Documents, Users, Audit, Settings, etc.
│   │   ├── routes/      # ProtectedRoute RBAC guard
│   │   └── services/    # Axios client with credentials & CSRF header injection
├── desktop-agent/
│   ├── README.md        # Companion agent scope & web-side integration summary
│   └── architecture.md  # TPM / loopback service / port isolation architecture
├── .env.example
└── .gitignore
```

---

## Core Security Controls

1. **Zero-Trust Document Authorization**:
   - Every uploaded or authored document is private by default and stored in `backend/storage/documents/` (never exposed as a static directory).
   - No permanent public document links or long-lived signed URLs exist.
   - Every `/api/documents/:id/view` and `/api/documents/:id/download` request validates session, MFA status, organization isolation, document ownership or active non-expired share, permission (`view_only` vs `view_and_download`), and DLP classification policies in real time.
2. **Immediate Access Revocation**:
   - Revoking a share updates MongoDB immediately (`status: 'revoked'`) and sends `Cache-Control: no-store` headers on document streams, blocking the recipient's very next request.
   - **Honest Limitation**: Previously downloaded local files on a recipient's device cannot be remotely deleted; use **View Only** and DLP download restrictions for sensitive materials.
3. **Authentication, Sessions & MFA**:
   - Passwords hashed with `bcryptjs` (cost 12) and validated against organization complexity rules.
   - Progressive account lockout after configurable failed login attempts.
   - HTTP-only session cookies paired with per-session CSRF tokens (`X-CSRF-Token`) and server-side `Session` revocation.
   - Real Google Authenticator TOTP (`otplib` + AES-256-GCM encrypted secrets + single-use recovery codes) and WebAuthn/FIDO2 passkeys (`@simplewebauthn/server` & `@simplewebauthn/browser`).
4. **Tamper-Evident Audit Logs**:
   - Every security and activity event computes `currentHash = sha256(previousHash + '|' + canonicalPayload)` plus an `HMAC-SHA256` signature.
   - Mongoose pre-hooks reject application-layer `update`/`delete` mutations on `AuditLog`.
   - `GET /api/audit-logs/verify` recomputes the entire sequence chain and flags any gaps or payload alterations.
   - **Honest Limitation**: If an attacker compromises both database root credentials AND `AUDIT_HMAC_SECRET`, they could recompute the entire chain. Production deployments should ship periodic signed checkpoints to external WORM storage or off-host backups.
5. **Cryptographic Ed25519 Document Signing & Encrypted Backups**:
   - Real Node.js `crypto` Ed25519 keypair certificates sign `(documentId + sha256 + serialNumber)` and verify against current file hashes.
   - Super Admin backups encrypt JSON snapshots with AES-256-GCM and verify SHA-256 integrity checksums.
6. **Desktop-Gated Super Admin & Biometric Honesty**:
   - Web-side trusted workstation enrollment and short-lived privileged step-up sessions are enforced.
   - Native TPM hardware key sealing, OS-level print/clipboard blocking, and mobile face liveness require the companion Desktop/Mobile agents and are never faked in browser JavaScript.

---

## Setup & Running Locally

### 1. Configure Environment Variables

Copy `.env.example` to `backend/.env` and set your MongoDB Atlas URI (or local MongoDB URI for development) and strong random secrets:

```bash
cp .env.example backend/.env
```

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Start Backend & Frontend

```bash
# Terminal 1 (Backend API on http://localhost:5000)
cd backend
npm run dev

# Terminal 2 (Frontend Vite dev server on http://localhost:5173)
cd frontend
npm run dev
```

On first startup (non-test mode), `ensureSeedData()` initializes the default `ValidShield Enterprise` organization and seeded development accounts (password for all demo accounts: `ValidShield!2026` — **change immediately in production**):

- **Super Admin**: `superadmin@validshield.io`
- **Scoped Admin**: `admin@validshield.io`
- **User (Owner)**: `alice@validshield.io`
- **User (Recipient)**: `bob@validshield.io`

---

## Automated Testing & Production Build

```bash
# Run all 15 backend Zero-Trust security & integration tests
cd backend && npm test

# Run frontend component tests & production build
cd frontend && npm test && npm run build
```

---

## Production Deployment Notes

- Set `NODE_ENV=production` and provide a TLS-enabled **MongoDB Atlas** `MONGODB_URI` with least-privilege DB user permissions.
- Generate unique 64-hex secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MFA_ENCRYPTION_KEY`, `AUDIT_HMAC_SECRET`, and `BACKUP_ENCRYPTION_KEY`.
- Serve the built `frontend/dist` behind HTTPS (reverse proxy such as Nginx / Caddy / Cloud Load Balancer) and configure `CLIENT_URL`, `RP_ID`, and `RP_ORIGIN` to match your HTTPS domain so WebAuthn passkeys and `Secure` HTTP-only cookies operate properly.
- Mount `backend/storage` on persistent private encrypted block storage (never inside any web root).
