# Security and search visibility review

Review date: 2026-12-03. This records source changes and automated evidence for the private preview. It is not an external penetration-test certificate.

## Addressed in this revision

- Authenticated admin authorization, MFA, independent approval and payment-integrity changes from the repository audit are included with their migrations and tests.
- Shared structured data escapes HTML delimiters, preventing a CMS value from closing a JSON-LD script element.
- Published article HTML is sanitized before server rendering; scripts, event handlers, frames, forms, unapproved attributes and unsafe URL schemes are removed.
- Production CSP no longer permits eval. Server Actions allow the configured application host rather than shared hosting wildcards. API writes reject mismatched Origin and cross-site Fetch Metadata, with signed webhook exemptions.
- New guest tracking codes contain 128 bits of cryptographic randomness. Existing tracking codes remain valid. Both tracking endpoints share lookup limits, validate inputs and expose only an explicit product-field allowlist. Tracking and receipts send no-store and no-referrer headers.
- Guest data checkout requires a Ghana recipient, a valid bundle identifier and a positive server-resolved price. Unsupported guest bill and number purchases cannot accept payment through the incomplete generic checkout flow.
- Guest verification routes share payment amount/currency/reference/customer checks and an atomic claim, preventing concurrent callback/webhook fulfillment. The order reference is persisted before payment initialization; failed guest webhook processing is marked for durable retry. A worker interruption after claiming an order needs operations reconciliation rather than blindly submitting delivery again.
- Paystack references use cryptographic randomness. Webhook verification requires the Paystack key and cannot fall back to an unrelated payment-provider token.
- Registration/profile exceptions return generic messages. Third-party widget identifiers are validated before inline script interpolation. Google Ads loading is opt-in with a validated identifier.
- Private/account/transaction routes have noindex metadata and HTTP headers. Preview indexing is blocked. Public metadata has unique canonical URLs and social images; public sitemaps exclude account, callback, checkout and tracking URLs.
- Unlimited generated keyword pages and fabricated product-price structured data were removed. Unsupported catchall URLs return 404. Structured organization data contains only verified product information.
- CI runs lint, tests, route checks, dependency audit and a production build on pushes and pull requests.

## Activation requirements and remaining limits

Previously exposed credentials must be rotated at their providers. Deleting current values does not invalidate credentials in repository history. This environment has no configured staging database, payment-provider, SMTP or storage credentials; signed-in admin/customer flows and external delivery integrations therefore need staging verification. Run the documented migrations and configure two existing owner accounts before enabling operations features.

The rate limiter is local to a process. Horizontally scaled deployments need a trusted edge or shared limiter. CSP still permits inline scripts for Next.js hydration and configured widgets; strict nonces require a coordinated rendering/cache rollout. The dependency audit describes known advisories at check time and cannot establish the absence of all security defects.

Production search indexing requires an explicit environment switch and rebuild. Keep the Cloud preview private and noindex. Verify ownership in Search Console, submit the production sitemap and monitor actual crawl/indexing results; metadata cannot guarantee search rankings.
