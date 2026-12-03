"use server";
import { requireStepUp, securityEvent } from "@/lib/platform/core";
import { cookies } from "next/headers";

import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/actions/auth";
import bcrypt from "bcryptjs";

export async function updateProfile(data: {
  firstName?: string;
  lastName?: string;
  phone?: string;
}) {
  await requireStepUp();
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const { firstName, lastName, phone } = data;

  if (phone) {
    const phoneRegex = /^0[2-5][0-9]\d{7}$/;
    if (!phoneRegex.test(phone)) {
      throw new Error("Please enter a valid ian phone number");
    }
  }

  if (!firstName && !lastName && !phone) return { success: true };

  await sql`
    UPDATE users
    SET first_name = ${firstName || user.first_name},
        last_name = ${lastName || user.last_name},
        phone = ${phone || user.phone}
    WHERE id = ${user.id}
  `;

  await securityEvent(user.id, "profile_changed", "Your account details changed", {}, "warning");
  return { success: true };
}

export async function updatePassword(data: {
  currentPassword?: string;
  newPassword?: string;
}) {
  await requireStepUp();
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const { currentPassword, newPassword } = data;
  if (!currentPassword || !newPassword) {
    return { success: false, error: "Current and new passwords are required" };
  }

  if (newPassword.length < 12 || newPassword.length > 72 || Buffer.byteLength(newPassword, "utf8") > 72) {
    return { success: false, error: "Use at least 12 characters and at most 72 UTF-8 bytes" };
  }

  const result = await sql`
    SELECT password_hash FROM users WHERE id = ${user.id}
  `;
  if (result.length === 0) return { success: false, error: "User not found" };

  const isValid = await bcrypt.compare(currentPassword, result[0].password_hash);
  if (!isValid) return { success: false, error: "Incorrect current password" };

  const newHash = await bcrypt.hash(newPassword, 12);

  await sql`
    UPDATE users
    SET password_hash = ${newHash}
    WHERE id = ${user.id}
  `;

  const token = (await cookies()).get("session_token")?.value || "";
  await sql`DELETE FROM auth_sessions WHERE user_id::text = ${user.id} AND token::text <> ${token}`;
  await securityEvent(user.id, "password_changed", "Your password changed and other sessions were signed out", {}, "warning");
  return { success: true };
}
