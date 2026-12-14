# Topchart release quality gate (92/100 minimum; 98/100 preferred)

This is a release acceptance plan, not a measured website score. No production data, payment credentials or customer accounts may be used for automated tests.

## Reproducible checks
- Install locked dependencies with `npm ci --legacy-peer-deps` using the supported Node version.
- Run `node --test scripts/quality-regression.cjs`, `npx tsc --noEmit`, `npm run lint`, `npm test -- --runInBand`, and `npm run build`.
- Run a dependency vulnerability audit; investigate critical/high findings and document exceptions.
- Use a staging database and payment-provider test environment to test authentication, OAuth, authorization, webhook signature checks, replay protection, payment amounts/currency, transaction idempotency, wallet reconciliation, refunds and provider outages.
- Test every discovered public, customer dashboard and admin page at 320, 390, 768, 1280 and 1440 px. Include keyboard navigation, focus, zoom at 200%, screen readers and reduced motion. No serious or critical axe violations.
- Measure Lighthouse performance, accessibility, best practices and SEO in mobile and desktop profiles on the deployed preview. Require a median of three runs >=92 per category (98 preferred) for the representative public URLs. Measure real-user Core Web Vitals separately when enough data exists (LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75).
- Verify actual HTTP statuses, canonical URLs, sitemap inventory, metadata, structured data, public service information, privacy and refund details, support access and all user journeys. Do not treat generated keyword variants or unverifiable marketing claims as quality evidence.
- Conduct a documented security and transaction-integrity review. An in-memory rate limiter is not a distributed abuse-control solution; verify a production shared limiter before release.
- Record the commit, deployment URL, test date, test output and unresolved issues. Do not certify 92/100 or 98/100 or merge with a failed deployment check.

## Incident-response note
Earlier registration logging included sensitive fields. The operator should restrict access to relevant historical logs, assess scope, invalidate exposed sessions if confirmed or suspected, and follow applicable incident-response procedures. Do not copy sensitive data into tickets.

## Credential exposure
A repeated credential-like literal was located in 23 tracked legacy provisioning, migration, session and test scripts. Those scripts are retired on this branch pending replacement by reviewed, environment-driven tooling. Do not use previous revisions of these scripts. The public Git history and existing accounts are unchanged: rotate matching active credentials and review access logs before production release.
