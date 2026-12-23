import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import {
  Booking,
  Profile,
  Slot,
  SlotUnavailableError,
  cancelBooking,
  closeBookingStore,
  connectBookingStore,
  createBooking,
  syncProfile,
} from "../booking-store.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
loadEnv({ path: resolve(here, "..", ".env") });
await connectBookingStore(process.env.MONGODB_URI || process.env.DATABASE_URL);

const testId = randomUUID();
const slotId = `booking-smoke-${testId}`;
const userId = `booking-smoke-user-${testId}`;
const references = [];

try {
  await Slot.create({
    slotId,
    templeId: "tirumala",
    activityName: "DarshanEase smoke test",
    slotDate: "2099-12-30",
    startTime: "08:00",
    endTime: "08:30",
    capacity: 2,
    bookedCount: 0,
    active: true,
  });

  const identity = {
    uid: userId,
    name: "Booking Store Test",
    email: `${testId}@example.invalid`,
  };
  const profile = await syncProfile(identity);
  assert.equal(profile.uid, userId);
  assert.equal(profile.email, identity.email);

  const bookingInput = {
    slotId,
    templeId: "tirumala",
    templeName: "Sri Venkateswara Temple",
    kind: "DARSHAN",
    category: "General Darshan",
    itemName: "General Darshan",
    date: "2099-12-30",
    quantity: 1,
    devotees: [{ name: "Pilgrim One", age: 35 }],
    requestKey: randomUUID(),
    userId,
    unitPrice: 0,
  };
  const [created, secondCreated] = await Promise.all([
    createBooking(bookingInput),
    createBooking({
      ...bookingInput,
      requestKey: randomUUID(),
      devotees: [{ name: "Pilgrim Two", age: 12 }],
    }),
  ]);
  references.push(created.booking.reference, secondCreated.booking.reference);
  assert.equal(created.booking.status, "CONFIRMED");
  assert.equal(created.booking.isOfficialTempleTicket, false);
  assert.equal(created.booking.devotees.length, 1);
  assert.equal(secondCreated.booking.status, "CONFIRMED");

  const retry = await createBooking(bookingInput);
  assert.equal(retry.reused, true);
  assert.equal(retry.booking.reference, created.booking.reference);
  assert.equal((await Slot.findOne({ slotId })).bookedCount, 2);

  await assert.rejects(
    createBooking({ ...bookingInput, requestKey: randomUUID(), devotees: [{ name: "Extra Pilgrim", age: 20 }] }),
    SlotUnavailableError,
  );
  assert.equal((await Slot.findOne({ slotId })).bookedCount, 2);

  const cancelled = await cancelBooking(created.booking.reference, userId);
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal((await Slot.findOne({ slotId })).bookedCount, 1);
  const cancelledSecond = await cancelBooking(secondCreated.booking.reference, userId);
  assert.equal(cancelledSecond.status, "CANCELLED");
  assert.equal((await Slot.findOne({ slotId })).bookedCount, 0);
  const repeatedCancel = await cancelBooking(created.booking.reference, userId);
  assert.equal(repeatedCancel.status, "CANCELLED");
  assert.equal((await Slot.findOne({ slotId })).bookedCount, 0);

  console.log("MongoDB booking smoke test passed: profile sync, confirmation, idempotency, capacity limits, cancellation, and capacity release.");
} finally {
  if (references.length) await Booking.deleteMany({ reference: { $in: references } });
  await Profile.deleteOne({ uid: userId });
  await Slot.deleteOne({ slotId });
  await closeBookingStore();
}
