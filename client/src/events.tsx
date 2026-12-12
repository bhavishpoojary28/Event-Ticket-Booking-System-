import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, eventTime, money, unavailable, type Booking, type EventItem } from "./api";

export function Modal({ title, close, children, busy = false }: { title: string; close: () => void; children: ReactNode; busy?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} onClose={close} onCancel={event => { if (busy) event.preventDefault(); }} aria-label={title}>
    <div className="dialog-head"><h2>{title}</h2><button type="button" onClick={close} disabled={busy}>Close</button></div>
    {children}
  </dialog>;
}

function Ticket({ booking }: { booking: Booking }) {
  return <article className="ticket-reveal">
    <div className="ticket-face"><p className="section-label">Doorline admission</p><h3>{booking.event?.name ?? "Event"}</h3>
      <p>{booking.event && eventTime(booking.event.startsAt)}</p><p>{booking.event?.venue}</p></div>
    <div className="ticket-stub"><strong>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</strong>
      <p>{money(booking.totalMinor)}</p><span className="ticket-stripe" aria-hidden="true" /><p className="ticket-code">{booking.id}</p></div>
  </article>;
}

const categoryPhotos: [RegExp, string][] = [
  [/concert|music|percussion/i, "concert"],
  [/tech|conference|summit/i, "conference"],
  [/\b(?:sports?|football|soccer|cricket|basketball|tennis|derby)\b/i, "sports"],
  [/\b(?:workshops?|classes|masterclass|printmaking)\b/i, "workshop"],
  [/\b(?:exhibitions?|galler(?:y|ies)|arts?)\b/i, "exhibition"],
  [/comedy|stand.up/i, "comedy"],
  [/culture|cultural|festival|dance|theatr/i, "culture"],
];

function EventPhoto({ event, eager }: { event: EventItem; eager: boolean }) {
  const category = categoryPhotos.find(([pattern]) => pattern.test(event.category))?.[1];
  const categoryPhoto = category ? `/event-photos/${category}.webp` : undefined;
  const [failed, setFailed] = useState<string[]>([]);
  const src = [event.imageUrl, categoryPhoto, "/event-photos/default.webp"].find(candidate => candidate && !failed.includes(candidate));
  return <div className="event-photo" aria-hidden="true">
    {src && <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async"
      referrerPolicy="no-referrer" onError={() => setFailed(current => [...current, src])} />}
  </div>;
}

const cardDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const cardTime = new Intl.DateTimeFormat("en-IN", { timeStyle: "short" });

function EventCard({ event, featured, book }: { event: EventItem; featured: boolean; book: () => void }) {
  const date = new Date(event.startsAt);
  return <li className="event-card">
    <EventPhoto event={event} eager={featured} />
    <div className="event-copy">
      <div className="event-kicker"><span>{event.category}</span><time dateTime={event.startsAt}>
        {cardDate.format(date)}
      </time></div>
      <h2>{event.name}</h2>
      <p className="event-venue">{event.venue}</p>
      <p className="event-date">{cardTime.format(date)}</p>
      <div className="event-footer">
        <div className="event-availability"><strong>{money(event.priceMinor)}</strong><span>{event.availableSeats ? `${event.availableSeats} seats left` : "Sold out"}</span></div>
        <button className="primary" disabled={unavailable(event)} onClick={book}>Book</button>
      </div>
    </div>
  </li>;
}

const MAX_TIMER_DELAY = 2_147_483_647;

function useBookingDeadline(deadline: number) {
  const [, refresh] = useState(0);

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    let timer: number | undefined;

    function schedule() {
      window.clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        refresh(version => version + 1);
      } else {
        timer = window.setTimeout(schedule, Math.min(remaining, MAX_TIMER_DELAY));
      }
    }

    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [deadline]);
}

export function Discovery({ token }: { token: string }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [query, setQuery] = useState("");
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState<EventItem | null>(null);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);
  const now = Date.now();
  const nextStart = events.reduce((nearest, event) => {
    const start = Date.parse(event.startsAt);
    return start > now ? Math.min(nearest, start) : nearest;
  }, Infinity);
  const chosenStart = chosen ? Date.parse(chosen.startsAt) : Infinity;
  useBookingDeadline(Math.min(nextStart, chosenStart > now ? chosenStart : Infinity));
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    api<{ events: EventItem[] }>(query ? `/events/search?${query}` : "/events", { token, signal: controller.signal })
      .then(result => setEvents(result.events))
      .catch(problem => { if (!controller.signal.aborted) setError(problem.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, query, reload]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const [key, input] of data) {
      const value = String(input).trim();
      if (!value) continue;
      if (key === "from" || key === "to") {
        params.set(key, new Date(`${value}T${key === "from" ? "00:00:00.000" : "23:59:59.999"}`).toISOString());
      } else if (key.endsWith("Minor")) params.set(key, String(Math.round(Number(value) * 100)));
      else params.set(key, value);
    }
    setQuery(params.toString());
  }

  return <main id="main" className="content-shell">
    <header className="listing-masthead"><p className="section-label">Doorline event guide</p><h1>Upcoming events<span>.</span></h1></header>
    <form className="filter-strip" onSubmit={filter} onReset={() => setQuery("")}>
      <label>Search<input name="q" placeholder="Event, venue or category" /></label>
      <label>From<input type="date" name="from" /></label><label>To<input type="date" name="to" /></label>
      <label>Min price (₹)<input type="number" name="minPriceMinor" min="0" step=".01" /></label>
      <label>Max price (₹)<input type="number" name="maxPriceMinor" min="0" step=".01" /></label>
      <button className="primary">Apply filters</button><button type="reset">Reset</button>
    </form>
    {loading ? <p role="status">Loading events…</p> : error ? <p role="alert">{error} <button onClick={() => setReload(value => value + 1)}>Retry</button></p> :
      events.length === 0 ? <p>No events match these filters.</p> : (
        <ul className="event-list">{events.map((event, index) => <EventCard key={event.id}
          event={event} featured={index === 0} book={() => setChosen(event)} />)}</ul>
      )}
    {chosen && <BookingForm event={chosen} token={token} close={() => setChosen(null)} saved={booking => {
      setChosen(null); setConfirmation(booking); setReload(value => value + 1);
    }} />}
    {confirmation && <Modal title="Booking confirmed" close={() => setConfirmation(null)}><Ticket booking={confirmation} /></Modal>}
  </main>;
}

function BookingForm({ event, token, close, saved }: { event: EventItem; token: string; close: () => void; saved: (booking: Booking) => void }) {
  const [count, setCount] = useState("1");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const quantity = Number(count);
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= event.availableSeats && !unavailable(event);

  async function submit(action: FormEvent<HTMLFormElement>) {
    action.preventDefault();
    if (!valid || pending || unavailable(event)) return;
    setPending(true); setError("");
    try {
      const result = await api<{ booking: Booking }>(`/events/${event.id}/book`, { method: "POST", body: { tickets: quantity }, token });
      saved(result.booking);
    } catch (problem) {
      setError((problem as Error).message);
    } finally { setPending(false); }
  }
  return <Modal title={event.name} close={close} busy={pending}>
    <form className="grid gap-4" onSubmit={submit}>
      <p>{event.availableSeats} seats available · {money(event.priceMinor)} per ticket</p>
      <label>Tickets<input type="number" min={1} max={event.availableSeats} step={1} value={count} onChange={input => setCount(input.target.value)} required /></label>
      <p>Total <strong>{valid ? money(quantity * event.priceMinor) : "—"}</strong></p>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={!valid || pending}>{pending ? "Booking…" : "Confirm booking"}</button>
    </form>
  </Modal>;
}

export function MyBookings({ token }: { token: string }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<{ bookings: Booking[] }>("/bookings/me", { token, signal: controller.signal })
      .then(data => setBookings(data.bookings))
      .catch(problem => { if (!controller.signal.aborted) setError(problem.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  async function confirm() {
    if (!cancel || pending) return;
    setPending(true); setError("");
    try {
      const result = await api<{ booking: Booking }>(`/bookings/${cancel.id}/cancel`, { method: "POST", token });
      setBookings(current => current.map(booking => booking.id === cancel.id ? result.booking : booking));
      setCancel(null);
    } catch (problem) { setError((problem as Error).message); } finally { setPending(false); }
  }
  return <main id="main" className="content-shell">
    <header className="listing-masthead"><h1>My bookings<span>.</span></h1></header>
    {error && !cancel && <p role="alert" className="error">{error}</p>}
    {loading ? <p role="status">Loading bookings…</p> : !bookings.length && !error ? <p>No bookings yet.</p> :
      <ul className="booking-list">{bookings.map(booking => <li key={booking.id}>
        <Ticket booking={booking} /><div className="booking-meta"><p><strong>{booking.status === "confirmed" ? "Confirmed" : "Cancelled"}</strong> · Booked {eventTime(booking.bookedAt)}</p>
        <button disabled={booking.status !== "confirmed" || !booking.event || Date.parse(booking.event.startsAt) <= Date.now()} onClick={() => { setError(""); setCancel(booking); }}>Cancel booking</button></div>
      </li>)}</ul>}
    {cancel && <Modal title="Cancel booking?" close={() => setCancel(null)} busy={pending}>
      <p>This returns {cancel.tickets} {cancel.tickets === 1 ? "seat" : "seats"} to {cancel.event?.name}.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={pending} onClick={confirm}>{pending ? "Cancelling…" : "Confirm cancellation"}</button>
    </Modal>}
  </main>;
}
