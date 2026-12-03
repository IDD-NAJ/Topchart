import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { sql } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ success: true, notifications: [], unreadCount: 0 });
  const results = await Promise.allSettled([
    sql`SELECT id,user_id,type,title,message,is_read,action_url,created_at FROM notifications WHERE user_id::text = ${user.id} ORDER BY created_at DESC LIMIT 50`,
    sql`SELECT id,kind,severity,title,details,read_at,created_at FROM platform_events WHERE user_id = ${user.id} AND hidden_at IS NULL ORDER BY created_at DESC LIMIT 50`,
  ]);
  const legacy = results[0].status === "fulfilled" ? results[0].value : [];
  const platform = results[1].status === "fulfilled" ? results[1].value : [];
  if (results.every(result => result.status === "rejected")) return NextResponse.json({ success: false, error: "Notifications are unavailable" }, { status: 503 });
  const notifications = [...legacy,...platform.map(event => ({ id: "platform:" + event.id, type: event.severity === "critical" ? "error" : event.severity === "warning" ? "warning" : "info", title: event.title, message: event.kind === "order_status" ? `Order ${event.details?.reference || ""}: ${event.details?.status || "updated"}` : "Open Security to review your account activity.", is_read: Boolean(event.read_at), action_url: event.kind === "order_status" ? "/dashboard/orders?reference=" + encodeURIComponent(event.details?.reference || "") : "/dashboard/security", created_at: event.created_at }))].sort((a,b) => new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
  return NextResponse.json({ success: true, notifications: notifications.slice(0, 50), unreadCount: notifications.filter(event => !event.is_read).length });
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { type, title, message, actionUrl } = body;

    if (!title || !message) {
      return NextResponse.json({ success: false, error: "Title and message required" }, { status: 400 });
    }

    const id = uuidv4();
    const result = await sql`
      INSERT INTO notifications (id, user_id, type, title, message, action_url, is_read, created_at)
      VALUES (
        ${id}::uuid,
        ${user.id}::uuid,
        ${type || "info"},
        ${title},
        ${message},
        ${actionUrl || null},
        false,
        NOW()
      )
      RETURNING id, type, title, message, is_read, action_url, created_at
    `;

    return NextResponse.json({ success: true, notification: result[0] }, { status: 201 });
  } catch (error) {
    console.error("[Notifications API] POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create notification" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const platformBody = await request.clone().json();
    if (typeof platformBody.notificationId === "string" && platformBody.notificationId.startsWith("platform:")) {
      await sql`UPDATE platform_events SET read_at = NOW() WHERE id::text = ${platformBody.notificationId.slice(9)} AND user_id = ${user.id}`;
      return NextResponse.json({ success: true });
    }
    if (platformBody.markAllRead) await sql`UPDATE platform_events SET read_at = NOW() WHERE user_id = ${user.id} AND read_at IS NULL`;
    const body = await request.json();
    const { notificationId, markAllRead } = body;

    if (markAllRead) {
      await sql`
        UPDATE notifications
        SET is_read = true
        WHERE user_id = ${user.id}::uuid AND is_read = false
      `;
      return NextResponse.json({ success: true, action: "all_read" });
    }

    if (!notificationId) {
      return NextResponse.json({ success: false, error: "notificationId required" }, { status: 400 });
    }

    await sql`
      UPDATE notifications
      SET is_read = true
      WHERE id = ${notificationId}::uuid AND user_id = ${user.id}::uuid
    `;

    return NextResponse.json({ success: true, action: "read" });
  } catch (error) {
    console.error("[Notifications API] PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update notification" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const platformBody = await request.clone().json();
    if (typeof platformBody.notificationId === "string" && platformBody.notificationId.startsWith("platform:")) {
      await sql`UPDATE platform_events SET hidden_at = NOW() WHERE id::text = ${platformBody.notificationId.slice(9)} AND user_id = ${user.id}`;
      return NextResponse.json({ success: true });
    }
    const body = await request.json();
    const { notificationId } = body;

    if (!notificationId) {
      return NextResponse.json({ success: false, error: "notificationId required" }, { status: 400 });
    }

    await sql`
      DELETE FROM notifications
      WHERE id = ${notificationId}::uuid AND user_id = ${user.id}::uuid
    `;

    return NextResponse.json({ success: true, action: "deleted" });
  } catch (error) {
    console.error("[Notifications API] DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete notification" },
      { status: 500 }
    );
  }
}
