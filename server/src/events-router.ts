import { Router } from "express";
import mongoose, { isObjectIdOrHexString, mongo } from "mongoose";
import { ApiError } from "./api-error";
import { Booking } from "./booking";
import { z } from "zod";
import { Event } from "./event";
import { bookEvent } from "./bookings-router";
import { presentEvent } from "./present-event";
import { requireAccount, requireAdmin } from "./require-account";

const MAX_EVENT_CAPACITY = 1_000_000;

const eventFields = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,40}$/),
  name: z.string().trim().min(1).max(160),
  venue: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  startsAt: z.iso.datetime({ offset: true }).transform(value => new Date(value)),
  priceMinor: z.number().int().min(0).max(100_000_000),
  imageUrl: z.string().trim().max(2048).refine(value => {
    const url = URL.parse(value);
    return url?.protocol === "https:" && !url.username && !url.password;
  }).nullable().optional(),
  availableSeats: z.number().int().min(0).max(MAX_EVENT_CAPACITY),
});

const updateFields = eventFields.omit({ availableSeats: true }).partial().strict()
  .refine(fields => Object.keys(fields).length > 0);
const seatFields = z.object({ seats: z.number().int().min(1).max(MAX_EVENT_CAPACITY) });
const searchText = z.string().trim().min(1).max(160).optional();
const searchDate = z.iso.datetime({ offset: true }).transform(value => new Date(value)).optional();
const searchPrice = z.string().regex(/^\d{1,9}$/).transform(Number).optional();
const searchFields = z.object({
  q: searchText, name: searchText, venue: searchText, category: searchText,
  from: searchDate, to: searchDate, minPriceMinor: searchPrice, maxPriceMinor: searchPrice,
});
const literal = (value: string) => new RegExp(RegExp.escape(value), "i");

function eventId(id: unknown) {
  if (typeof id !== "string" || !isObjectIdOrHexString(id)) {
    throw new ApiError(400, "INVALID_ID", "Enter a valid event identifier.");
  }
  return id;
}

export function createEventsRouter(secret?: string) {
  const router = Router();
  router.use(requireAccount(secret));

  router.get("/", async (_req, res) => {
    const events = await Event.find({ archivedAt: null, startsAt: { $gt: new Date() } }).sort({ startsAt: 1, _id: 1 });
    res.json({ events: events.map(presentEvent) });
  });

  router.post("/", requireAdmin, async (req, res) => {
    const event = eventFields.safeParse(req.body);
    if (!event.success) {
      res.status(400).json({ error: { code: "INVALID_EVENT", message: "Check the event details and seat count." } });
      return;
    }
    try {
      await Event.init();
      const created = await Event.create(event.data);
      res.status(201).json({ event: presentEvent(created) });
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        res.status(409).json({ error: { code: "EVENT_CODE_IN_USE", message: "An event already uses that code." } });
        return;
      }
      throw error;
    }
  });

  router.get("/search", async (req, res) => {
    const parsed = searchFields.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "INVALID_FILTER", "Check the search filters.");
    const { q, name, venue, category, from, to, minPriceMinor, maxPriceMinor } = parsed.data;
    if ((from && to && from > to) ||
        (minPriceMinor !== undefined && maxPriceMinor !== undefined && minPriceMinor > maxPriceMinor)) {
      throw new ApiError(400, "INVALID_RANGE", "The start of a range must come before its end.");
    }
    const events = await Event.find({
      archivedAt: null,
      startsAt: { $gt: new Date(), ...(from && { $gte: from }), ...(to && { $lte: to }) },
      ...(name && { name: literal(name) }),
      ...(venue && { venue: literal(venue) }),
      ...(category && { category: literal(category) }),
      ...(q && { $or: [{ name: literal(q) }, { venue: literal(q) }, { category: literal(q) }] }),
      ...(minPriceMinor !== undefined || maxPriceMinor !== undefined ? {
        priceMinor: {
          ...(minPriceMinor !== undefined && { $gte: minPriceMinor }),
          ...(maxPriceMinor !== undefined && { $lte: maxPriceMinor }),
        },
      } : {}),
    }).sort({ startsAt: 1, _id: 1 });
    res.json({ events: events.map(presentEvent) });
  });

  router.put("/:id", requireAdmin, async (req, res) => {
    const id = eventId(req.params.id);
    const fields = updateFields.safeParse(req.body);
    if (!fields.success) throw new ApiError(400, "INVALID_EVENT", "Check the event details.");
    try {
      const updated = await Event.findOneAndUpdate({ _id: id, archivedAt: null }, { $set: fields.data }, { returnDocument: "after" });
      if (!updated) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");
      res.json({ event: presentEvent(updated) });
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        throw new ApiError(409, "EVENT_CODE_IN_USE", "An event already uses that code.");
      }
      throw error;
    }
  });

  router.post("/:id/add-seats", requireAdmin, async (req, res) => {
    const id = eventId(req.params.id);
    const input = seatFields.safeParse(req.body);
    if (!input.success) throw new ApiError(400, "INVALID_SEATS", "Enter a positive whole number of seats.");
    const event = await mongoose.connection.transaction(async session => {
      // Every booking and cancellation writes this event in its own transaction.
      // Writing it first makes concurrent inventory changes retry against a fresh snapshot.
      const updated = await Event.findOneAndUpdate(
        { _id: id, archivedAt: null },
        { $inc: { availableSeats: input.data.seats } },
        { returnDocument: "after", session },
      );
      if (!updated) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");

      const [confirmed] = await Booking.aggregate<{ tickets: number }>([
        { $match: { eventId: updated._id, status: "confirmed" } },
        { $group: { _id: null, tickets: { $sum: "$tickets" } } },
      ]).session(session);
      if (updated.availableSeats + (confirmed?.tickets ?? 0) > MAX_EVENT_CAPACITY) {
        throw new ApiError(409, "SEAT_LIMIT", "This would exceed the event seat limit.");
      }
      return updated;
    });
    res.json({ event: presentEvent(event) });
  });

  router.delete("/:id", requireAdmin, async (req, res) => {
    const id = eventId(req.params.id);
    await mongoose.connection.transaction(async session => {
      const now = new Date();
      const event = await Event.findOneAndUpdate(
        { _id: id, archivedAt: null },
        { $set: { archivedAt: now } },
        { returnDocument: "after", session },
      );
      if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");
      if (event.startsAt > now && await Booking.exists({ eventId: id, status: "confirmed" }).session(session)) {
        throw new ApiError(409, "ACTIVE_BOOKINGS", "Cancel or fulfil active bookings before archiving this event.");
      }
    });
    res.status(204).end();
  });

  router.post("/:id/book", bookEvent);
  return router;
}
