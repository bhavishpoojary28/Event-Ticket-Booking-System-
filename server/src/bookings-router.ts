import { Router, type RequestHandler } from "express";
import mongoose, { isObjectIdOrHexString } from "mongoose";
import { ApiError } from "./api-error";
import { Booking, type BookingDocument } from "./booking";
import { Event } from "./event";
import { presentEvent } from "./present-event";
import { requireAccount } from "./require-account";
import { parseTicketCount } from "./ticket-count";

function presentBooking(booking: BookingDocument, event: ReturnType<typeof presentEvent> | null) {
  return {
    id: booking.id,
    event,
    tickets: booking.tickets,
    priceMinor: booking.priceMinor,
    totalMinor: booking.totalMinor,
    status: booking.status,
    bookedAt: booking.createdAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
  };
}

function identifier(id: unknown) {
  if (typeof id !== "string" || !isObjectIdOrHexString(id)) {
    throw new ApiError(400, "INVALID_ID", "Enter a valid identifier.");
  }
  return id;
}

export const bookEvent: RequestHandler = async (req, res) => {
  const eventId = identifier(req.params.id);
  const tickets = parseTicketCount(req.body);
  if (tickets === null) throw new ApiError(400, "INVALID_TICKETS", "Choose a positive whole number of tickets.");

  await Booking.init();
  const booking = await mongoose.connection.transaction(async session => {
    const event = await Event.findOneAndUpdate(
      { _id: eventId, archivedAt: null, startsAt: { $gt: new Date() }, availableSeats: { $gte: tickets } },
      { $inc: { availableSeats: -tickets } },
      { returnDocument: "after", session },
    );
    if (!event) {
      const exists = await Event.exists({ _id: eventId, archivedAt: null }).session(session);
      if (!exists) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");
      throw new ApiError(409, "EVENT_UNAVAILABLE", "The event has started or there are too few seats.");
    }
    const saved = await new Booking({
      userId: res.locals.account.id, eventId, tickets,
      priceMinor: event.priceMinor, totalMinor: event.priceMinor * tickets, status: "confirmed",
    }).save({ session });
    return presentBooking(saved, presentEvent(event));
  });
  res.status(201).json({ booking });
};

export function createBookingsRouter(secret?: string) {
  const router = Router();
  router.use(requireAccount(secret));

  router.get("/me", async (_req, res) => {
    const bookings = await Booking.find({ userId: res.locals.account.id }).sort({ createdAt: -1 });
    const events = await Event.find({ _id: { $in: bookings.map(booking => booking.eventId) } });
    const byId = new Map(events.map(event => [event.id, presentEvent(event)]));
    res.json({ bookings: bookings.map(booking => presentBooking(booking, byId.get(booking.eventId.toString()) ?? null)) });
  });

  router.post("/:id/cancel", async (req, res) => {
    const id = identifier(req.params.id);
    const booking = await mongoose.connection.transaction(async session => {
      const owned = { _id: id, userId: res.locals.account.id };
      const cancelled = await Booking.findOneAndUpdate(
        { ...owned, status: "confirmed" },
        { $set: { status: "cancelled", cancelledAt: new Date() } },
        { returnDocument: "after", session },
      );
      if (!cancelled) {
        const exists = await Booking.exists(owned).session(session);
        if (!exists) throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        throw new ApiError(409, "BOOKING_CANCELLED", "This booking has already been cancelled.");
      }

      const event = await Event.findOneAndUpdate(
        { _id: cancelled.eventId, startsAt: { $gt: new Date() } },
        { $inc: { availableSeats: cancelled.tickets } },
        { returnDocument: "after", session },
      );
      if (!event) throw new ApiError(409, "CANCELLATION_CLOSED", "Cancellation closes when the event starts.");
      return presentBooking(cancelled, presentEvent(event));
    });
    res.json({ booking });
  });
  return router;
}

