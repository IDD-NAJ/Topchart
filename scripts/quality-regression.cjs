const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const read = (path) => readFileSync(path, "utf8");

test("registration diagnostics exclude raw request and session results", () => {
  for (const path of ["src/lib/auth-context.tsx", "src/app/api/auth/register/route.ts"]) {
    assert.doesNotMatch(read(path), /console\.log\([^\n]*(?:JSON\.stringify\((?:requestBody|body|registerData|result)\b)/);
  }
});
test("authentication helpers remain server-only", () => {
  const src = read("src/lib/actions/auth.ts");
  assert.match(src, /import "server-only"/);
  assert.doesNotMatch(src, /^"use server";/m);
  assert.match(src, /Number\.isFinite\(amount\)/);
  assert.match(src, /AND wallet_balance >=/);
});
test("Google authentication has state and verified email checks", () => {
  const start = read("src/app/api/auth/google/route.ts");
  const callback = read("src/app/api/auth/google/callback/route.ts");
  assert.match(start, /randomBytes\(32\)/);
  assert.match(start, /topchart_oauth_state/);
  assert.match(callback, /state !== expectedState/);
  assert.match(callback, /verified_email !== true/);
});
test("public page does not impose a global loading delay or zoom restriction", () => {
  assert.doesNotMatch(read("src/lib/auth-context.tsx"), /MIN_PRELOAD_DURATION/);
  assert.doesNotMatch(read("src/app/globals.css"), /zoom:\s*0\.87/);
  assert.doesNotMatch(read("src/app/layout.tsx"), /maximumScale:\s*1/);
  assert.match(read("src/app/globals.css"), /prefers-reduced-motion/);
});
test("structured data uses safe script markup without fabricated offers", () => {
  assert.match(read("src/components/seo/json-ld.tsx"), /application\/ld\+json/);
  assert.doesNotMatch(read("src/app/layout.tsx"), /'script:ld\+json'/);
  assert.doesNotMatch(read("src/app/[slug]/page.tsx"), /lowPrice:\s*'5\.00'/);
});
test("offscreen media and support chat do not silently consume resources", () => {
  const media = read("src/components/responsive-media.tsx");
  assert.match(media, /setIsInView\(entry\.isIntersecting\)/);
  assert.match(media, /videoRef\.current\.pause\(\)/);
  const chat = read("src/components/tawk-chat.tsx");
  assert.doesNotMatch(chat, /console\.error\s*=/);
  assert.doesNotMatch(chat, /window\.onerror\s*=/);
  assert.doesNotMatch(chat, /setAttributes/);
});


test("administrator status APIs reject failed authorization", () => {
  const src = read("src/app/api/admin/service-status/route.ts");
  assert.equal((src.match(/if \(!admin\.ok\)/g) || []).length, 3);
  assert.doesNotMatch(src, /admin\.id\b/);
  assert.match(src, /admin\.userId/);
});
test("wallet deposits require stored amount and currency validation", () => {
  for (const path of ["src/app/api/payments/verify/route.ts", "src/app/api/payments/webhook/route.ts"]) {
    const src = read(path);
    assert.match(src, /expectedAmount/);
    assert.match(src, /Number\.isSafeInteger/);
    assert.match(src, /currency/);
    assert.match(src, /status != 'success'/);
  }
  assert.match(read("src/lib/paystack-utils.ts"), /timingSafeEqual/);
});
test("service pages and sitemap share their canonical registry", () => {
  assert.match(read("src/app/[slug]/page.tsx"), /serviceLandingPages/);
  assert.match(read("src/app/sitemap.ts"), /serviceLandingSlugs/);
  assert.match(read("src/app/[slug]/page.tsx"), /service\.question/);
});
