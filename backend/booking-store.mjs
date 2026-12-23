import { randomUUID } from "node:crypto";
import mongoose from "mongoose";

const { Schema } = mongoose;

const profileSchema = new Schema({
  uid: { type: String, required: true, unique: true },
  name: { type: String, default: "" },
  email: { type: String, required: true },
}, { timestamps: true });

const slotSchema = new Schema({
  slotId: { type: String, required: true, unique: true },
  templeId: { type: String, required: true, index: true },
  activityName: { type: String, required: true },
  slotDate: { type: String, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  capacity: { type: Number, required: true, min: 0 },
  bookedCount: { type: Number, required: true, min: 0, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });

slotSchema.index({ templeId: 1, slotDate: 1, startTime: 1 });

const devoteeSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  age: { type: Number, required: true, min: 0, max: 120 },
}, { _id: false });

const bookingSchema = new Schema({
  reference: { type: String, required: true, unique: true },
  requestKey: { type: String, required: true },
  userId: { type: String, required: true, index: true },
  templeId: { type: String, required: true },
  templeName: { type: String, required: true },
  kind: { type: String, enum: ["DARSHAN", "SEVA"], required: true },
  category: { type: String, default: "" },
  itemName: { type: String, required: true },
  slotId: { type: String, required: true },
  slotDate: { type: String, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1, max: 6 },
  devotees: { type: [devoteeSchema], required: true },
  unitPrice: { type: Number, required: true, min: 0 },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["CONFIRMED", "CANCELLED"], default: "CONFIRMED" },
  provider: { type: String, required: true, default: "DARSHANEASE_MANAGED" },
  isOfficialTempleTicket: { type: Boolean, default: false },
  officialReference: { type: String, default: null },
  officialConfirmedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
}, { timestamps: true });

bookingSchema.index({ userId: 1, requestKey: 1 }, { unique: true });
bookingSchema.index({ userId: 1, createdAt: -1 });

export const Profile = mongoose.models.DarshanEaseProfile ||
  mongoose.model("DarshanEaseProfile", profileSchema);
export const Slot = mongoose.models.DarshanEaseSlot ||
  mongoose.model("DarshanEaseSlot", slotSchema);
export const Booking = mongoose.models.DarshanEaseBooking ||
  mongoose.model("DarshanEaseBooking", bookingSchema);

export class SlotUnavailableError extends Error {
  constructor() {
    super("That time slot is no longer available or has insufficient seats.");
    this.name = "SlotUnavailableError";
  }
}

export class BookingStateError extends Error {
  constructor(message) {
    super(message);
    this.name = "BookingStateError";
  }
}

export async function connectBookingStore(uri) {
  if (!uri) throw new Error("Set MONGODB_URI (or DATABASE_URL) to connect the booking database.");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  await Promise.all([Profile.init(), Slot.init(), Booking.init()]);
}

export async function closeBookingStore() {
  await mongoose.disconnect();
}

export async function syncProfile(identity) {
  const updates = {
    email: identity.email,
  };
  if (identity.name) updates.name = identity.name;
  const profile = await Profile.findOneAndUpdate(
    { uid: identity.uid },
    { $set: updates, $setOnInsert: { uid: identity.uid } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  return {
    uid: profile.uid,
    name: profile.name,
    email: profile.email,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export async function seedSlots(seed, expectedTempleIds) {
  if (!seed || !Array.isArray(seed.dates) || !Array.isArray(seed.templeIds) ||
      !Array.isArray(seed.timeSlots) || typeof seed.activityName !== "string") {
    throw new Error("Slot seed file has an invalid shape.");
  }
  if (seed.templeIds.length !== expectedTempleIds.length ||
      expectedTempleIds.some((id) => !seed.templeIds.includes(id)) ||
      new Set(seed.templeIds).size !== seed.templeIds.length ||
      new Set(seed.dates).size !== seed.dates.length ||
      new Set(seed.timeSlots.map((slot) => slot.startTime)).size !== seed.timeSlots.length) {
    throw new Error("Slot seed must contain each configured temple ID and unique dates/times.");
  }

  const configuredIds = [];
  const today = new Date().toISOString().slice(0, 10);
  for (const templeId of seed.templeIds) {
    for (const date of seed.dates) {
      const parsedDate = new Date(`${date}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) ||
          parsedDate.toISOString().slice(0, 10) !== date) {
        throw new Error(`Invalid slot date: ${date}`);
      }
      for (const slot of seed.timeSlots) {
        const validTime = (time) => /^\d{2}:\d{2}$/.test(time) &&
          Number(time.slice(0, 2)) < 24 && Number(time.slice(3, 5)) < 60;
        if (!Number.isInteger(slot.capacity) || slot.capacity < 0 ||
            !validTime(slot.startTime) || !validTime(slot.endTime) ||
            slot.endTime <= slot.startTime) {
          throw new Error(`Invalid slot configuration for ${templeId} on ${date}.`);
        }

        const slotId = `${templeId}-${date}-${slot.startTime.replace(":", "")}`;
        configuredIds.push(slotId);
        const values = {
          templeId,
          activityName: seed.activityName,
          slotDate: date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          capacity: slot.capacity,
          active: true,
        };
        let result;
        try {
          result = await Slot.updateOne(
            { slotId, bookedCount: { $lte: slot.capacity } },
            { $set: values, $setOnInsert: { slotId, bookedCount: 0 } },
            { upsert: true, runValidators: true },
          );
        } catch (error) {
          if (error?.code === 11000) {
            throw new Error(`Cannot reduce ${slotId} capacity below its existing booking count.`);
          }
          throw error;
        }
        if (!result.matchedCount && !result.upsertedCount) {
          throw new Error(`Cannot reduce ${slotId} capacity below its existing booking count.`);
        }
      }
    }
  }
  await Slot.updateMany(
    { slotDate: { $gte: today }, slotId: { $nin: configuredIds } },
    { $set: { active: false } },
  );
}

export async function listSlots(templeId) {
  const today = new Date().toISOString().slice(0, 10);
  const slots = await Slot.find({ templeId, active: true, slotDate: { $gte: today } })
    .sort({ slotDate: 1, startTime: 1 })
    .lean();
  return slots.map((slot) => {
    const remaining = Math.max(0, slot.capacity - slot.bookedCount);
    return {
      id: slot.slotId,
      templeId: slot.templeId,
      activityName: slot.activityName,
      date: slot.slotDate,
      startTime: slot.startTime,
      endTime: slot.endTime,
      capacity: slot.capacity,
      bookedCount: slot.bookedCount,
      remaining,
      status: remaining === 0 ? "FULL" : "OPEN",
      scope: "DARSHANEASE_BOOKING",
    };
  });
}

export function formatBooking(booking) {
  const item = typeof booking.toObject === "function" ? booking.toObject() : booking;
  return {
    id: String(item._id),
    reference: item.reference,
    uid: item.userId,
    templeId: item.templeId,
    templeName: item.templeName,
    kind: item.kind,
    category: item.category,
    itemName: item.itemName,
    date: item.slotDate,
    startTime: item.startTime,
    endTime: item.endTime,
    quantity: item.quantity,
    devotees: item.devotees,
    unitPrice: item.unitPrice,
    amount: item.amount,
    status: item.status,
    paymentStatus: "NOT_COLLECTED",
    provider: item.provider,
    isOfficialTempleTicket: false,
    createdAt: item.createdAt,
    cancelledAt: item.cancelledAt,
  };
}

export async function listBookings(userId) {
  const bookings = await Booking.find({ userId }).sort({ createdAt: -1 }).lean();
  return bookings.map(formatBooking);
}

export async function getBooking(reference, userId) {
  const booking = await Booking.findOne({ reference, userId }).lean();
  return booking ? formatBooking(booking) : null;
}

export async function createBooking(input) {
  const session = await mongoose.startSession();
  let booking;
  let reused = false;
  try {
    await session.withTransaction(async () => {
      const prior = await Booking.findOne({
        userId: input.userId,
        requestKey: input.requestKey,
      }).session(session).lean();
      if (prior) {
        booking = prior;
        reused = true;
        return;
      }

      const slot = await Slot.findOneAndUpdate({
        slotId: input.slotId,
        templeId: input.templeId,
        slotDate: input.date,
        active: true,
        $expr: {
          $gte: [{ $subtract: ["$capacity", "$bookedCount"] }, input.quantity],
        },
      }, {
        $inc: { bookedCount: input.quantity },
      }, { new: true, session });
      if (!slot) throw new SlotUnavailableError();

      const created = new Booking({
        reference: `DE-${randomUUID().replace(/-/g, "").slice(0, 14).toUpperCase()}`,
        requestKey: input.requestKey,
        userId: input.userId,
        templeId: input.templeId,
        templeName: input.templeName,
        kind: input.kind,
        category: input.category || "",
        itemName: input.itemName,
        slotId: slot.slotId,
        slotDate: slot.slotDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
        quantity: input.quantity,
        devotees: input.devotees,
        unitPrice: input.unitPrice,
        amount: input.unitPrice * input.quantity,
        status: "CONFIRMED",
        provider: "DARSHANEASE_MANAGED",
        isOfficialTempleTicket: false,
      });
      await created.save({ session });
      booking = created.toObject();
    });
  } catch (error) {
    if (error?.code === 11000) {
      const prior = await Booking.findOne({
        userId: input.userId,
        requestKey: input.requestKey,
      }).lean();
      if (prior) {
        booking = prior;
        reused = true;
      } else {
        throw error;
      }
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }
  return { booking: formatBooking(booking), reused };
}

export async function cancelBooking(reference, userId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const current = await Booking.findOne({ reference, userId }).session(session);
      if (!current) return;
      if (current.status === "CANCELLED") {
        booking = current.toObject();
        return;
      }
      if (current.status !== "CONFIRMED") {
        throw new BookingStateError("This booking can no longer be cancelled.");
      }

      const released = await Slot.updateOne(
        { slotId: current.slotId, bookedCount: { $gte: current.quantity } },
        { $inc: { bookedCount: -current.quantity } },
        { session },
      );
      if (released.matchedCount !== 1) {
        throw new Error("The slot capacity could not be released safely.");
      }
      current.status = "CANCELLED";
      current.cancelledAt = new Date();
      await current.save({ session });
      booking = current.toObject();
    });
  } finally {
    await session.endSession();
  }
  return booking ? formatBooking(booking) : null;
}

export async function verifyBooking(reference) {
  const booking = await Booking.findOne({ reference, status: "CONFIRMED" })
    .select("reference templeName itemName slotDate startTime")
    .lean();
  if (!booking) return { valid: false, message: "DarshanEase booking reference was not found or is no longer active." };
  return {
    valid: true,
    reference: booking.reference,
    temple: booking.templeName,
    booking: booking.itemName,
    date: booking.slotDate,
    time: booking.startTime,
    notice: "This verifies a DarshanEase booking only, not an official temple ticket.",
  };
}
