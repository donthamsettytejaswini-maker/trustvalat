# ValidShield Desktop Agent (Companion Specification)

This directory defines the architecture and integration contract for the ValidShield Desktop Agent companion application.

## Current Web-Side Support (Implemented in ValidShield Backend & Frontend)

- **Trusted Device Registry**: Super Admins and users can enroll, inspect, suspend, and revoke trusted workstations (`TrustedDevice` model + `/api/trusted-devices` endpoints).
- **WebAuthn / FIDO2 Hardware Passkeys**: Real browser-native cryptographic passkey registration and step-up verification via `@simplewebauthn/server` and `@simplewebauthn/browser`.
- **Short-Lived Privileged Sessions**: Super Admin sensitive actions validate recent step-up authentication (`privilegedUntil` timestamp on `Session`) and trusted workstation policy enforcement.
- **Honest Capability Reporting**: Features requiring the native desktop binary (TPM key sealing, OS-level clipboard/print blocking, local posture telemetry) are clearly marked in the UI as requiring the companion Desktop Agent rather than simulated in browser JS.

See [architecture.md](./architecture.md) for the complete protocol and security boundary specification.
