import { Router } from "express";
import { mongo } from "mongoose";
import { z } from "zod";
import { Event } from "./event";
import { bookEvent } from "./bookings-router";
import { presentEvent } from "./present-event";
import { requireAccount, requireAdmin } from "./require-account";

const eventFields = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,40}$/),
  name: z.string().trim().min(1).max(160),
  venue: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  startsAt: z.iso.datetime({ offset: true }).transform(value => new Date(value)),
  priceMinor: z.number().int().min(0).max(100_000_000),
  availableSeats: z.number().int().min(0).max(1_000_000),
});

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

  router.post("/:id/book", bookEvent);
  return router;
}

