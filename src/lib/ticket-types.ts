export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TicketChannel = "EMAIL" | "CHAT" | "IN_APP";
export type TicketSenderType = "USER" | "ADMIN" | "SYSTEM";

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderType: TicketSenderType;
  body: string;
  attachments: string[] | null;
  createdAt: Date;
}

export const TICKET_CATEGORIES = [
  "General",
  "Payment & Billing",
  "Account & Security",
  "Data Bundles",
  "Foreign Numbers",
  "Technical Issue",
  "Reseller",
  "Other",
] as const;

export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export interface Ticket {
  id: string;
  userId: string;
  subject: string;
  category: string;
  status: TicketStatus;
  priority: TicketPriority;
  channel: TicketChannel;
  externalRef: string | null;
  createdAt: Date;
  updatedAt: Date;
  messages?: TicketMessage[];
}
