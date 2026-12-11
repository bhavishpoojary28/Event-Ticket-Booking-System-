import { z } from "zod";

const ticketRequest = z.object({ tickets: z.number().int().positive() });

export function parseTicketCount(body: unknown): number | null {
  const result = ticketRequest.safeParse(body);
  return result.success ? result.data.tickets : null;
}
