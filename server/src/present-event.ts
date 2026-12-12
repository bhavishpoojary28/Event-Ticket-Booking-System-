import type { InferSchemaType, HydratedDocument } from "mongoose";
import { Event } from "./event";

type EventDocument = HydratedDocument<InferSchemaType<typeof Event.schema>>;

export function presentEvent(event: EventDocument) {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    priceMinor: event.priceMinor,
    imageUrl: event.imageUrl ?? null,
    availableSeats: event.availableSeats,
  };
}
