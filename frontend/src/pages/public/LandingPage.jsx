import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Lock,
  Zap,
  ScrollText,
  KeyRound,
  FileCheck2,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

const CAPABILITIES = [
  {
    index: '01',
    tag: 'CACHE-CONTROL: NO-STORE',
    icon: Zap,
    title: 'Immediate Access Revocation',
    body: 'No permanent public URLs or long-lived signed links. Documents stream directly through authorized backend gates.',
  },
  {
    index: '02',
    tag: 'FIDO2 + TOTP',
    icon: KeyRound,
    title: 'TOTP & WebAuthn Passkeys',
    body: 'Step-up authentication, account lockout protection, HTTP-only CSRF-protected cookies, and active session revocation.',
  },
  {
    index: '03',
    tag: 'SHA-256 + HMAC',
    icon: ScrollText,
    title: 'Tamper-Evident Audit Logs',
    body: 'Every upload, view, share, revocation, and policy edit is hash-linked and verifiable via cryptographic chain audit.',
  },
  {
    index: '04',
    tag: 'ED25519 SIGNING',
    icon: FileCheck2,
    title: 'Ed25519 Document Signing',
    body: 'Issue user certificates, sign documents against SHA-256 file digests, and verify signatures cryptographically.',
  },
  {
    index: '05',
    tag: 'TENANT ISOLATION',
    icon: Building2,
    title: 'Multi-Role Enterprise Portals',
    body: 'Separate Super Admin, Scoped Admin, and User portals with organization-level isolation and approval workflows.',
  },
  {
    index: '06',
    tag: 'AES-256-GCM',
    icon: Lock,
    title: 'DLP & Encrypted Backups',
    body: 'Classification policies, preview watermarks, IP binding rules, trusted workstations, and AES-256-GCM encrypted backups.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col">
      {/* Precision Header Bar */}
      <header className="sticky top-0 z-30 bg-navy-950/85 backdrop-blur-md border-b border-sky-400/15">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-cyan-400/35 flex items-center justify-center">
              <Shield className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="flex items-baseline gap-3">
              <span className="font-display font-bold text-lg tracking-tight text-white">
                ValidShield
              </span>
              <span className="hidden md:inline-block font-mono text-[11px] text-cyan-300/90 border-l border-sky-400/25 pl-3">
                ZERO-TRUST DOCUMENT SECURITY
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/login">
              <Button variant="darkOutline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="primary" size="sm">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Product-Led Split Hero */}
      <section className="border-b border-sky-400/15 bg-navy-950/35 backdrop-blur-[2px]">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08] text-white">
              Your Data. Your Infrastructure. Your Rules.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              ValidShield enforces real-time authorization on every document request, private
              non-public storage, cryptographic Ed25519 signing, hardware-backed MFA, and
              tamper-evident hash-chained audit logging.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/login">
                <Button size="lg" variant="primary">
                  Access Security Portal
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/register">
                <Button size="lg" variant="darkOutline">
                  Create Enterprise Account
                </Button>
              </Link>
            </div>

            <div className="pt-4 border-t border-sky-400/15 grid grid-cols-3 gap-4 max-w-xl text-xs">
              <div>
                <div className="font-mono text-cyan-300 font-semibold">DEFAULT DENY</div>
                <div className="text-slate-400 mt-0.5">Per-request DB authz</div>
              </div>
              <div>
                <div className="font-mono text-cyan-300 font-semibold">ZERO PUBLIC URLS</div>
                <div className="text-slate-400 mt-0.5">Private binary streaming</div>
              </div>
              <div>
                <div className="font-mono text-cyan-300 font-semibold">HASH-CHAINED</div>
                <div className="text-slate-400 mt-0.5">Append-only audit log</div>
              </div>
            </div>
          </div>

          {/* Authentic Enforcement Telemetry Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-sky-400/25 bg-navy-950/85 backdrop-blur-md shadow-modal overflow-hidden">
              <div className="px-4 py-3 border-b border-sky-400/15 bg-navy-900/80 flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono text-xs text-cyan-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  GATEWAY POLICY ENGINE
                </div>
                <span className="font-mono text-[11px] text-slate-400">REAL-TIME ENFORCEMENT</span>
              </div>

              <div className="p-4 space-y-2.5 font-mono text-xs">
                <div className="p-3 rounded-lg bg-navy-900/75 border border-sky-400/15 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-slate-200">GET /documents/:id/view</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Share active • Permission: view_only
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    <CheckCircle2 className="w-3 h-3" /> 200 STREAM
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-navy-900/75 border border-sky-400/15 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-slate-200">DELETE /shares/:shareId</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Owner revokes recipient access
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 text-cyan-200 border border-sky-400/30">
                    REVOKED
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-400/30 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-slate-100">GET /documents/:id/view</div>
                    <div className="text-[11px] text-rose-200/80 mt-0.5">
                      Next request blocked immediately
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-400/35">
                    <Ban className="w-3 h-3" /> 403 DENIED
                  </span>
                </div>

                <div className="pt-2 border-t border-sky-400/15 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Audit Chain Integrity</span>
                  <span className="text-emerald-300">SHA-256 + HMAC VERIFIED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Capability Matrix */}
      <section className="max-w-7xl w-full mx-auto px-6 py-14 flex-1">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <div className="font-mono text-xs text-cyan-300 uppercase tracking-wider">
              Platform Architecture
            </div>
            <h2 className="text-2xl font-bold text-white mt-1">
              Six Enforcement Layers. Zero Blind Trust.
            </h2>
          </div>
          <Link
            to="/login"
            className="text-xs font-mono text-cyan-300 hover:text-white inline-flex items-center gap-1"
          >
            OPEN PORTAL <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-sky-400/20 border border-sky-400/25 rounded-2xl overflow-hidden shadow-modal">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                to="/login"
                className="group bg-navy-950/88 hover:bg-navy-900/95 backdrop-blur-md p-6 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono text-[11px] text-cyan-300/90">
                      {item.index} / {item.tag}
                    </span>
                    <Icon className="w-4 h-4 text-cyan-300 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <h3 className="text-base font-semibold text-white group-hover:text-cyan-200 transition-colors">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.body}</p>
                </div>

                <div className="mt-5 pt-3 border-t border-sky-400/10 flex items-center justify-between text-xs font-medium text-slate-400 group-hover:text-cyan-300">
                  <span>Authenticate to access</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="bg-navy-950/85 backdrop-blur-md text-slate-400 text-xs py-5 px-6 border-t border-sky-400/15">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>ValidShield Enterprise Zero-Trust Document Security Platform</span>
          <span className="font-mono text-slate-500">Your Data. Your Infrastructure. Your Rules.</span>
        </div>
      </footer>
    </div>
  );
}
