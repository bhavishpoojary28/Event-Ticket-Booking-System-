export type Account = { id: string; name: string; email: string; role: "customer" | "admin" };
export type Session = { token: string; user: Account };
export type EventItem = {
  id: string; code: string; name: string; venue: string; category: string;
  startsAt: string; priceMinor: number; availableSeats: number; imageUrl?: string | null;
};
export type Booking = {
  id: string; event: EventItem | null; tickets: number; priceMinor: number;
  totalMinor: number; status: "confirmed" | "cancelled"; bookedAt: string;
};

export async function api<T>(path: string, options: { method?: string; body?: unknown; token?: string; signal?: AbortSignal } = {}): Promise<T> {
  const response = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api${path}`, {
    method: options.method,
    headers: {
      ...(options.body !== undefined && { "Content-Type": "application/json" }),
      ...(options.token && { Authorization: `Bearer ${options.token}` }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error?.message ?? "Unable to reach Doorline. Please try again.");
  return result as T;
}

export const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);
export const eventTime = (date: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short" }).format(new Date(date));
export const unavailable = (event: EventItem) => event.availableSeats === 0 || Date.parse(event.startsAt) <= Date.now();
