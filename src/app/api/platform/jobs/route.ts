import { NextResponse } from "next/server";
import { platformRoute, safeEqual, PlatformError } from "@/lib/platform/core";
import { runPlatformJobs } from "@/lib/platform/jobs";
import { purgeExpiredKyc } from "@/lib/platform/kyc";
export const POST = platformRoute(async request => {
  const expected = process.env.CRON_SECRET, actual = request.headers.get("authorization") || "";
  if (!expected || !safeEqual(actual, `Bearer ${expected}`)) throw new PlatformError(401, "Unauthorized");
  return NextResponse.json({ success: true, ...await runPlatformJobs(), kyc: await purgeExpiredKyc() });
});
