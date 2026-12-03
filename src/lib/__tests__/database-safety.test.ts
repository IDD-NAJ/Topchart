import { sql } from "@/lib/db";
import { Pool } from "@neondatabase/serverless";

const mockQuery = jest.fn();
jest.mock("@neondatabase/serverless", () => ({ Pool: jest.fn().mockImplementation(() => ({ query: (...args: unknown[]) => mockQuery(...args), connect: async () => ({ query: async (statement: string, values?: unknown[]) => ["BEGIN","COMMIT","ROLLBACK"].includes(statement) ? { rows: [] } : mockQuery(statement, values), release: jest.fn() }) })), neonConfig: {} }));

beforeEach(() => { process.env.DATABASE_URL = "postgresql://test:test@localhost/test"; mockQuery.mockReset(); });
afterEach(() => { delete process.env.DATABASE_URL; jest.restoreAllMocks(); });

test("does not retry a write after a lost connection", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  const failure = Object.assign(new Error("Connection lost after server may have committed"), { code: "ECONNRESET" });
  mockQuery.mockRejectedValue(failure);
  await expect(sql`UPDATE users SET wallet_balance = wallet_balance + ${20} WHERE id = ${"user-1"}`).rejects.toThrow("Connection lost");
  expect(mockQuery).toHaveBeenCalledTimes(1);
  expect(Pool).toHaveBeenCalled();
});
test("keeps user-supplied values outside the SQL text", async () => {
  mockQuery.mockResolvedValue({ rows: [] });
  const unsafeValue = "user'; DROP TABLE users; --";
  await sql`DELETE FROM auth_sessions WHERE user_id = ${unsafeValue}`;
  expect(mockQuery).toHaveBeenCalledWith("DELETE FROM auth_sessions WHERE user_id = $1", [unsafeValue]);
});
