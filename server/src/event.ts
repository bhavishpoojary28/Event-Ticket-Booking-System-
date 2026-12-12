import { model, Schema } from "mongoose";

const eventSchema = new Schema({
  code: { type: String, unique: true, required: true },
  name: { type: String, required: true },
  venue: { type: String, required: true },
  category: { type: String, required: true },
  startsAt: { type: Date, required: true },
  priceMinor: { type: Number, required: true },
  availableSeats: { type: Number, required: true },
  imageUrl: { type: String, default: null },
  archivedAt: { type: Date, default: null },
}, { timestamps: true });

eventSchema.index({ archivedAt: 1, startsAt: 1 });

export const Event = model("Event", eventSchema);
