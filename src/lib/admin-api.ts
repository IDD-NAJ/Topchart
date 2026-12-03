import { NextResponse } from "next/server";

export function withAdminApiErrors<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args) => {
    try { return await handler(...args); }
    catch (error) {
      console.error("Admin API request failed", error);
      return NextResponse.json({ success: false, error: "This operation is unavailable. Please retry or contact the administrator." }, { status: 503 });
    }
  };
}
