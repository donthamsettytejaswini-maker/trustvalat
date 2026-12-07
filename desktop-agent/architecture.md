# ValidShield Desktop Agent Architecture

## Overview

The **ValidShield Desktop Agent** is a planned native companion workstation service designed to enforce hardware-backed device trust and privileged step-up verification for Super Admin operations and high-sensitivity DLP enforcement.

> **Architectural Integrity Notice**: Ordinary browser JavaScript cannot access OS-level TPM/Secure Enclave hardware keys, enforce OS clipboard/print blocking, or guarantee physical network port isolation. These capabilities require the native companion agent running outside the browser sandbox.

## Companion Responsibilities

1. **Device Enrollment & Hardware Identity**
   - Generates a non-exportable asymmetric keypair inside the OS TPM 2.0 (Windows), Secure Enclave (macOS), or PKCS#11 HSM.
   - Registers the public key and workstation fingerprint with `POST /api/trusted-devices/enroll`.

2. **Device Posture & Health Checks**
   - Verifies full-disk encryption (BitLocker / FileVault), OS patch level, endpoint protection status, and screen-lock policy before issuing a posture attestation token.

3. **Loopback-Only Local Service & Port Isolation**
   - Binds strictly to `127.0.0.1` on an ephemeral or dedicated high port (`127.0.0.1:47890`) using an OS-authenticated named pipe or mutual-TLS / signed challenge flow.
   - **Important**: Binding a web server or Express API to `localhost` alone does **not** secure a browser-based admin console against malicious local processes or CSRF/DNS-rebinding. Therefore:
     - The ValidShield backend enforces strict CORS, CSRF tokens, HTTP-only `SameSite=Strict` cookies, WebAuthn origin checks, and short-lived privileged step-up tokens.
     - Privileged Super Admin ports/endpoints are never exposed without authenticated, step-up verified sessions and trusted device checks.

4. **Privileged Step-Up Approval**
   - Sensitive Super Admin actions (policy changes, backup restores, admin promotions, IP binding edits) trigger a step-up challenge that can be satisfied via WebAuthn/FIDO2 passkey or a signed challenge from the enrolled Desktop Agent.

5. **Desktop DLP Enforcement**
   - Native document viewer wrapper for `Highly Confidential` files when policy requires desktop-only viewing, enabling OS-level print/clipboard/watermark enforcement.
