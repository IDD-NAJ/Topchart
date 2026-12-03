import "server-only";
import { sql } from "@/lib/db";
import { getCurrentUser } from "@/lib/actions/auth";
import { nanoid } from "nanoid";

import type { Ticket, TicketPriority, TicketMessage } from "@/lib/ticket-types";
export type { Ticket, TicketPriority, TicketMessage } from "@/lib/ticket-types";

export async function getTickets() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const tickets = await sql`
    SELECT * FROM tickets 
    WHERE "userId" = ${user.id} 
    ORDER BY "createdAt" DESC
  `;

  return tickets as unknown as Ticket[];
}

export async function getTicketById(id: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const ticketResult = await sql`
    SELECT * FROM tickets 
    WHERE id = ${id} AND "userId" = ${user.id}
  `;

  if (!ticketResult || ticketResult.length === 0) return null;

  const messages = await sql`
    SELECT * FROM ticket_messages 
    WHERE "ticketId" = ${id} 
    ORDER BY "createdAt" ASC
  `;

  const ticket = ticketResult[0] as unknown as Ticket;
  ticket.messages = messages as unknown as TicketMessage[];

  return ticket;
}

export async function createTicket(data: {
  subject: string;
  message: string;
  reference?: string;
  priority?: TicketPriority;
  category?: string;
}) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  if (data.reference) {
    const owned = await sql`SELECT id FROM transactions WHERE reference = ${data.reference} AND user_id::text = ${user.id}`;
    if (!owned.length) throw new Error("Order not found or unauthorized");
    data.message = `Order reference: ${data.reference}\n\n${data.message}`;
  }
  const ticketId = `TKT-${nanoid(10).toUpperCase()}`;
  const now = new Date();
  const category = data.category || "General";

  await sql`
    INSERT INTO tickets (id, "userId", subject, category, status, priority, channel, "createdAt", "updatedAt")
    VALUES (
      ${ticketId},
      ${user.id},
      ${data.subject},
      ${category},
      'OPEN'::"TicketStatus",
      ${data.priority || 'MEDIUM'}::"TicketPriority",
      'IN_APP'::"TicketChannel",
      ${now},
      ${now}
    )
  `;

  const messageId = nanoid();
  await sql`
    INSERT INTO ticket_messages (id, "ticketId", "senderType", body, "createdAt")
    VALUES (
      ${messageId},
      ${ticketId},
      'USER'::"TicketSenderType",
      ${data.message},
      ${now}
    )
  `;

  return { id: ticketId };
}

export async function closeTicket(ticketId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const ticketResult = await sql`
    SELECT id FROM tickets WHERE id = ${ticketId} AND "userId" = ${user.id}
  `;
  if (!ticketResult || ticketResult.length === 0) throw new Error("Ticket not found or unauthorized");

  const now = new Date();
  await sql`
    UPDATE tickets SET status = 'CLOSED'::"TicketStatus", "updatedAt" = ${now}
    WHERE id = ${ticketId}
  `;
  return { ok: true };
}

export async function reopenTicket(ticketId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  const ticketResult = await sql`
    SELECT id FROM tickets WHERE id = ${ticketId} AND "userId" = ${user.id}
  `;
  if (!ticketResult || ticketResult.length === 0) throw new Error("Ticket not found or unauthorized");

  const now = new Date();
  await sql`
    UPDATE tickets SET status = 'OPEN'::"TicketStatus", "updatedAt" = ${now}
    WHERE id = ${ticketId}
  `;
  return { ok: true };
}

export async function sendTicketMessage(ticketId: string, body: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");

  // Verify ownership
  const ticketResult = await sql`
    SELECT id FROM tickets WHERE id = ${ticketId} AND "userId" = ${user.id}
  `;
  if (!ticketResult || ticketResult.length === 0) throw new Error("Ticket not found or unauthorized");

  const messageId = nanoid();
  const now = new Date();

  await sql`
    INSERT INTO ticket_messages (id, "ticketId", "senderType", body, "createdAt")
    VALUES (
      ${messageId}, 
      ${ticketId}, 
      'USER'::"TicketSenderType", 
      ${body}, 
      ${now}
    )
  `;

  await sql`
    UPDATE tickets SET "updatedAt" = ${now} WHERE id = ${ticketId}
  `;

  return { id: messageId };
}
