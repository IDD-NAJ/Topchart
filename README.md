This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Trust and operations platform

Use Node 22 or newer, `npm ci`, and a private, nonproduction PostgreSQL database for initial verification. Copy `.env.example` to `.env.local`, configure its values through the environment secret manager, then run `npm run platform:migrate`. The migration runner applies the password recovery and platform migrations atomically, locks concurrent runners, and refuses changes to already recorded migrations. Existing application tables must already exist; this runner does not bootstrap the legacy product database.

Set `NEXT_PUBLIC_APP_URL` to the exact HTTPS preview origin before building. This origin is also the WebAuthn relying party and Google callback origin. Changing domains requires registering passkeys for the new domain. Set `PLATFORM_OWNER_EMAILS` to two independent, existing ADMIN accounts. Each owner must sign in and enroll an authenticator or passkey at `/dashboard/security`. Existing administrator status alone does not grant operations permissions. Owners authorize subsequent role changes through independent approval; there is no sample administrator or default password.

Generate independent random keys for `PLATFORM_ENCRYPTION_KEY`, `AUDIT_SIGNING_KEY`, `CRON_SECRET`, and `BACKUP_ATTESTATION_SECRET`. The encryption key must contain exactly 64 hexadecimal characters. Store it separately from database backups and retain old keys securely until encrypted records have been migrated; changing it without migration makes factors, pending webhooks, and backups unreadable. Secrets previously committed to this repository must be rotated with their issuing providers, including the exposed database connection. Removing current-file values does not remove Git history or invalidate credentials.

Customer entry points:

| Feature | Entry point |
| --- | --- |
| Order tracking and delivery progress | `/dashboard/orders` |
| Device and session management | `/dashboard/security` |
| Passkeys, authenticator verification, recovery codes | `/dashboard/security` |
| Explicit purchase review | Current purchase confirmation forms; server-authoritative catalog prices |
| Order-linked support | Order details → Get help |
| Saved recipients | `/dashboard/recipients` |
| Ghana mobile and likely network checks | Recipient form; portability warning requires confirmation |
| Repeat purchases at current prices | Order details → Review a repeat purchase |
| Spending limits and approaching-limit alerts | `/dashboard/budgets` |
| Security activity notices | `/dashboard/security` and notifications |
| Text size, contrast, reduced motion | `/dashboard/preferences` |
| Refund requests and progress | `/dashboard/refunds` |
| Notification preferences | `/dashboard/preferences` |
| Personal-data export and deletion requests | `/dashboard/privacy` |
| Recent identity confirmation for sensitive actions | `/dashboard/security`; enforced by server and purchase database trigger |

Administrator entry point: `/admin/control`. Its 20 tools cover mandatory MFA, roles, independent approvals, audit integrity, gateway reconciliation, fraud review, provider checks, durable webhooks, order exceptions, customer support, private identity reviews, credential rotation metadata, administrator sessions, security alerts, versioned prices, service incidents, backup restoration evidence, validated bulk operations, privacy requests, and operational analytics. Role permissions are enforced server-side. Wallet adjustments, refunds, access changes, base-price publication/rollback, bulk writes, and account erasure require a different authorized administrator to approve. Scheduled proposals expire after seven days and recheck both participants' permissions before execution. Base bundle prices remain subject to existing markup and override rules.

Configure SMTP for email delivery and sandbox provider credentials for live integration testing. Payment reconciliation records gateway amount/currency evidence; it does not automatically credit wallets or certify provider settlement. Refunds require recorded payment evidence and independent delivery review. Provider checks make read-only calls. Webhooks require provider signatures, encrypt their raw payloads, deduplicate exact deliveries, and cap retries. Provider-level fulfillment idempotency remains necessary for retries across interrupted external calls.

Configure private Supabase buckets for KYC and backups. Public buckets are rejected. KYC download links expire after 60 seconds, uploads are bounded, images are re-encoded, and expired files are removed by the worker. Configure document malware scanning and operational review before accepting production identity documents. Financial retention defaults to 2,555 days and requires the operator's legal policy review; retained transaction references and legally required financial records are not erased by account anonymization. Publish the approved policy before production use.

Schedule an authenticated POST to `/api/platform/jobs` every minute with `Authorization: Bearer <CRON_SECRET>`. This processes approved scheduled changes, webhook retries, email delivery, incident expiry, and document cleanup. Use a secret-aware scheduler; never put the bearer token in a URL. Schedule `npm run platform:backup` separately on a trusted worker with PostgreSQL `pg_dump` and `pg_restore` installed. It needs source credentials, a dedicated restore host with permission to create disposable databases, private storage, and the internal app URL. It encrypts and uploads the dump, downloads and verifies its hash, restores into a newly generated database, checks the audit chain, and submits signed evidence. The worker deletes only its generated restore database. A queued backup or a configured secret is not evidence of a successful restoration.

The audit trigger rejects ordinary UPDATE, DELETE, and TRUNCATE operations. Hash chains and signed checkpoints detect changes; database superusers can alter database controls. Store signed checkpoints in independent immutable storage for stronger evidence. Backup artifacts use private storage; object-lock retention must be configured at the storage layer if required.

Verification commands: `npm run typecheck`, `npm run lint`, `npm test -- --runInBand`, `npm run check:routes`, `npm audit`, and `npm run build`. Integration tests execute the real migration, approval, refund, spending, and audit SQL in an isolated PostgreSQL engine. They do not use production credentials or send live payments. Complete sandbox end-to-end tests for provider delivery, SMTP, physical passkey registration, private storage, scheduler execution, and backup restoration before production activation.

## Motion, search visibility and security review

Public sections and card grids reveal on entry, with shared hover, focus, tab and page transitions. Reveals enhance content already present in the document. Device reduced-motion preferences and the account accessibility setting disable movement. Pointer hover effects apply only on devices with a fine pointer. Above-the-fold content is not delayed by scroll reveals.

The Netlify production context enables search indexing; deploy previews and branch deploys keep it disabled. On other hosts, search visibility is opt-in: set `SEO_INDEXING_ENABLED=true` only on the live `topchart.store` deployment with `NEXT_PUBLIC_APP_URL=https://topchart.store`, then rebuild. Keep it false for Cloud and staging; preview hosts remain noindex even if it is accidentally enabled. Public pages use unique canonical URLs and consistent Open Graph/Twitter previews. Authenticated, authentication, checkout, receipt and tracking routes send noindex headers and metadata. The sitemap includes public editorial/service pages and published CMS articles only, with real article modification dates. Article HTML is sanitized on the server and present in the first response. Unsupported catchall keyword URLs return 404. Submit `/sitemap.xml` in Search Console after production activation; optionally configure the actual `GOOGLE_SITE_VERIFICATION` token. Rankings and rich results cannot be guaranteed.

The follow-up security review escapes all shared JSON-LD serializers, removes production CSP eval permission, narrows Server Action origins, rejects cross-site API mutations, validates third-party widget identifiers and removes provider details from public tracking responses. New tracking links use 128 bits of cryptographic randomness; old links continue to work. Tracking lookups share a rate-limit bucket across tracking numbers. The current rate limiter is per process; configure a trusted edge or shared rate limiter for horizontally scaled production. Guest checkout currently supports server-priced data bundles with a required Ghana recipient number; other guest product types remain disabled until their pricing and delivery flow are implemented. Do not weaken this validation to accept client amounts.

CSP retains inline-script permission for Next.js hydration and configured widgets; a strict nonce policy requires coordinated rendering/cache and third-party changes. Current dependency audit and tests are point-in-time checks, not a guarantee that every vulnerability is eliminated. Rotate the historically exposed credentials noted above and complete the staging integration checks before production activation.
