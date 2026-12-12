import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

const bookingSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
  tickets: { type: Number, required: true },
  priceMinor: { type: Number, required: true },
  totalMinor: { type: Number, required: true },
  status: { type: String, enum: ["confirmed", "cancelled"], required: true },
  cancelledAt: { type: Date, default: null },
}, { timestamps: true });

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ eventId: 1, status: 1 });

export const Booking = model("Booking", bookingSchema);
export type BookingDocument = HydratedDocument<InferSchemaType<typeof bookingSchema>>;
