import { NextResponse } from "next/server";
import { platformRoute, readBody, text } from "@/lib/platform/core";
import { kycAccess, uploadKyc } from "@/lib/platform/kyc";
import { withRateLimit } from "@/lib/rate-limit";
const handler = platformRoute(async request => {
  if (request.headers.get("content-type")?.includes("multipart/form-data")) return NextResponse.json({ success: true, requestId: await uploadKyc(request) });
  const body = await readBody(request);
  return NextResponse.json({ success: true, url: await kycAccess(text(body.id, "document", 40)) });
});
export const POST = withRateLimit({ type: "payment", maxRequests: 5 })(async request => handler(request) as Promise<NextResponse>);
