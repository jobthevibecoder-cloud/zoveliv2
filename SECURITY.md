# Security Policy — ZOVELI V2

A monitored security contact and response SLA must be published before public launch. Do not put sensitive vulnerability reports in public issues.

Security principles: default deny; least privilege; RLS on every exposed table; verified server-side identity; roles from trusted database state; no browser secret keys; strict input validation; parameterised SQL; no PII/secrets in logs; private storage for verification evidence; idempotent financial state; provider-side payment confirmation; incident runbook and jurisdictional breach timelines.

Target OWASP ASVS 5.0 Level 2 for authenticated workflows. Payment, identity, admin and tenant-isolation paths need enhanced review. Use NIST SP 800-218 SSDF practices throughout the SDLC.

Before launch: live auth tests, two-user RLS tests, secret scanning, dependency audit, no critical/high vulnerabilities, backup restore test, incident drill, transfer review, legal contacts and payment sandbox/reconciliation complete.
