import { useEffect, useState, type FormEvent } from "react";
import { api, eventTime, money, type EventItem } from "./api";
import { Modal } from "./events";

type Action = { kind: "create" } | { kind: "edit" | "seats" | "delete"; event: EventItem };

function localInput(date: string) {
  const current = new Date(date);
  return new Date(current.valueOf() - current.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function Admin({ token }: { token: string }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [action, setAction] = useState<Action | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<{ events: EventItem[] }>("/events", { token, signal: controller.signal })
      .then(data => setEvents(data.events))
      .catch(problem => { if (!controller.signal.aborted) setError(problem.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  function apply(updated: EventItem | null, id?: string) {
    setEvents(current => {
      const others = current.filter(item => item.id !== id && item.id !== updated?.id);
      return (updated ? [...others, updated] : others).sort((first, second) => first.startsAt.localeCompare(second.startsAt));
    });
    setAction(null);
  }

  return <main id="main" className="content-shell">
    <header className="listing-masthead admin-masthead"><h1>Manage events<span>.</span></h1><button className="primary" onClick={() => setAction({ kind: "create" })}>Create event</button></header>
    {loading ? <p role="status">Loading events…</p> : error ? <p role="alert" className="error">{error}</p> :
      !events.length ? <p>No upcoming events.</p> :
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th scope="col">Event</th><th scope="col">Start</th><th scope="col">Price</th><th scope="col">Available</th><th scope="col">Actions</th></tr></thead>
          <tbody>{events.map(event => <tr key={event.id}>
            <th scope="row">{event.name}<small>{event.code} · {event.venue} · {event.category}</small></th>
            <td>{eventTime(event.startsAt)}</td><td>{money(event.priceMinor)}</td><td>{event.availableSeats || "Sold out"}</td>
            <td><div className="admin-actions">
              <button onClick={() => setAction({ kind: "edit", event })}>Edit</button>
              <button onClick={() => setAction({ kind: "seats", event })}>Add seats</button>
              <button onClick={() => setAction({ kind: "delete", event })}>Delete</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
    {action && <AdminForm action={action} token={token} close={() => setAction(null)} saved={apply} />}
  </main>;
}

function AdminForm({ action, token, close, saved }: {
  action: Action; token: string; close: () => void; saved: (event: EventItem | null, id?: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const event = action.kind === "create" ? undefined : action.event;
  const title = { create: "Create event", edit: "Edit event", seats: "Add seats", delete: "Delete event?" }[action.kind];

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    if (pending) return;
    const values = new FormData(submission.currentTarget);
    setPending(true); setError("");
    try {
      const path = event ? `/events/${event.id}` : "/events";
      if (action.kind === "delete") {
        await api(path, { method: "DELETE", token });
        saved(null, event?.id);
        return;
      }

      const response = action.kind === "seats"
        ? await api<{ event: EventItem }>(`${path}/add-seats`, { method: "POST", body: { seats: Number(values.get("seats")) }, token })
        : await api<{ event: EventItem }>(path, {
          method: event ? "PUT" : "POST", token,
          body: {
            imageUrl: String(values.get("imageUrl") ?? "").trim() || null,
            name: values.get("name"), code: values.get("code"), venue: values.get("venue"), category: values.get("category"),
            startsAt: new Date(String(values.get("startsAt"))).toISOString(),
            priceMinor: Math.round(Number(values.get("price")) * 100),
            ...(action.kind === "create" && { availableSeats: Number(values.get("seats")) }),
          },
        });
      saved(response.event, event?.id);
    } catch (problem) { setError((problem as Error).message); } finally { setPending(false); }
  }

  return <Modal title={title} close={close} busy={pending}>
    <form className="grid gap-4" onSubmit={submit}>
      {action.kind === "delete" ? <p>Remove {event?.name} from discovery? Existing booking history will remain available.</p> :
        action.kind === "seats" ? <><p>{event?.name} · {event?.availableSeats} available</p>
          <label>Additional seats<input name="seats" type="number" min="1" max="1000000" step="1" required /></label></> :
          <>
            <label>Event name<input name="name" defaultValue={event?.name} maxLength={160} required /></label>
            <label>Event code<input name="code" defaultValue={event?.code} pattern="[A-Za-z0-9\-]+" maxLength={40} required /></label>
            <label>Venue<input name="venue" defaultValue={event?.venue} maxLength={160} required /></label>
            <label>Image URL (optional)<input name="imageUrl" type="url" placeholder="https://…" defaultValue={event?.imageUrl ?? ""} maxLength={2048} /></label>
            <label>Category<input name="category" defaultValue={event?.category} maxLength={80} required /></label>
            <label>Starts at (local time)<input type="datetime-local" name="startsAt" defaultValue={event && localInput(event.startsAt)} required /></label>
            <label>Ticket price (₹)<input type="number" name="price" min="0" max="1000000" step=".01" defaultValue={event && event.priceMinor / 100} required /></label>
            {action.kind === "create" && <label>Available seats<input name="seats" type="number" min="0" max="1000000" step="1" required /></label>}
          </>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={pending}>{pending ? "Saving…" : action.kind === "delete" ? "Confirm deletion" : "Save"}</button>
    </form>
  </Modal>;
}
