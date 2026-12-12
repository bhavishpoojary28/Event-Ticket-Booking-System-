const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { createApp } = require("../../dist/server/app");

async function verifyRegistration() {
  const replica = await MongoMemoryReplSet.create({
    binary: { version: "8.0.12", downloadDir: "node_modules/.cache/mongodb" },
    replSet: { count: 1 },
  });
  try {
    await mongoose.connect(replica.getUri(), { dbName: "doorline_test", serverSelectionTimeoutMS: 5000 });
    const jwtSecret = "isolated-test-signing-secret-at-least-32-bytes";
    const app = createApp({ jwtSecret });
    const email = "asha@example.com";
    const password = "example-password";
    const credentials = { name: "Asha Rao", email: "ASHA@example.com", password, role: "admin" };
    const response = await request(app).post("/api/auth/register").send(credentials);
    assert.equal(response.status, 201);
    assert.match(response.body.user.id, /^[a-f0-9]{24}$/);
    assert.deepEqual(response.body.user, { id: response.body.user.id, name: "Asha Rao", email, role: "customer" });
    const users = mongoose.connection.collection("users");
    const stored = await users.findOne({ email });
    assert.equal(stored.role, "customer");
    assert.equal(await bcrypt.compare(password, stored.passwordHash), true);
    const duplicate = await request(app).post("/api/auth/register").send({ ...credentials, email });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, "EMAIL_IN_USE");
    assert.equal(await users.countDocuments({ email }), 1);
    const login = await request(app).post("/api/auth/login").send(credentials);
    assert.equal(login.status, 200);
    assert.deepEqual(login.body.user, response.body.user);
    const { createAccessTokens } = require("../../dist/server/access-tokens");
    assert.equal(createAccessTokens(jwtSecret).verify(login.body.token), response.body.user.id);
    const invalid = await request(app).post("/api/auth/login").send({ ...credentials, password: "wrong-password" });
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.error.code, "INVALID_CREDENTIALS");
    const customerAuth = `Bearer ${login.body.token}`;
    await users.updateOne({ email }, { $set: { role: "admin" } });
    const adminAuth = customerAuth;
    const event = {
      code: "DOOR-01", name: "Night of Percussion", venue: "Foundry Hall", category: "Concert",
      startsAt: new Date(Date.now() + 86400000).toISOString(), priceMinor: 45000, availableSeats: 12,
    };
    const noAuth = await request(app).get("/api/events");
    assert.equal(noAuth.status, 401);
    const second = { name: "Sam Rao", email: "sam@example.com", password: "example-password" };
    assert.equal((await request(app).post("/api/auth/register").send(second)).status, 201);
    const customer = await request(app).post("/api/auth/login").send(second);
    const denied = await request(app).post("/api/events").set("Authorization", `Bearer ${customer.body.token}`).send(event);
    assert.equal(denied.status, 403);
    const created = await request(app).post("/api/events").set("Authorization", adminAuth).send(event);
    assert.equal(created.status, 201);
    assert.equal(created.body.event.availableSeats, 12);
    const duplicateEvent = await request(app).post("/api/events").set("Authorization", adminAuth).send(event);
    assert.equal(duplicateEvent.status, 409);
    const past = { ...event, code: "DOOR-OLD", startsAt: "2000-01-01T00:00:00.000Z" };
    assert.equal((await request(app).post("/api/events").set("Authorization", adminAuth).send(past)).status, 201);
    const upcoming = await request(app).get("/api/events").set("Authorization", customerAuth);
    assert.equal(upcoming.status, 200);
    assert.deepEqual(upcoming.body.events.map(item => item.code), ["DOOR-01"]);
    const index = await request(app).post("/api/events").set("Authorization", adminAuth).send({
      ...event, code: "DOOR-RACE", availableSeats: 2,
    });
    assert.equal(index.status, 201);
    const url = `/api/events/${index.body.event.id}/book`;
    const authorization = `Bearer ${customer.body.token}`;
    const invalidQuantity = await request(app).post(url).set("Authorization", authorization).send({ tickets: 0 });
    assert.equal(invalidQuantity.status, 400);
    const bookings = await Promise.all([authorization, adminAuth].map(token =>
      request(app).post(url).set("Authorization", token).send({ tickets: 2 }),
    ));
    assert.deepEqual(bookings.map(result => result.status).sort(), [201, 409]);
    const winner = bookings.findIndex(result => result.status === 201);
    const owner = [authorization, adminAuth][winner];
    const stranger = [adminAuth, authorization][winner];
    const booking = bookings[winner].body.booking;
    assert.equal(booking.totalMinor, 90000);
    assert.equal(booking.status, "confirmed");
    const listing = await request(app).get("/api/bookings/me").set("Authorization", owner);
    assert.equal(listing.status, 200);
    assert.equal(listing.body.bookings[0].id, booking.id);
    const cancel = `/api/bookings/${booking.id}/cancel`;
    assert.equal((await request(app).post(cancel).set("Authorization", stranger)).status, 404);
    const cancellations = await Promise.all([1, 2].map(() => request(app).post(cancel).set("Authorization", owner)));
    assert.deepEqual(cancellations.map(result => result.status).sort(), [200, 409]);
    const restored = await request(app).get("/api/events").set("Authorization", owner);
    assert.equal(restored.body.events.find(item => item.code === "DOOR-RACE").availableSeats, 2);
    const listPath = "/api/events/search?name=percussion&venue=foundry&category=concert&minPriceMinor=45000&maxPriceMinor=45000";
    const search = await request(app).get(listPath).set("Authorization", owner);
    assert.equal(search.status, 200);
    assert.equal(search.body.events.length, 2);
    const eventPath = `/api/events/${index.body.event.id}`;
    assert.equal((await request(app).put(eventPath).set("Authorization", adminAuth).send({ code: event.code })).status, 409);
    assert.equal((await request(app).put(eventPath).set("Authorization", adminAuth).send({ priceMinor: 50000 })).status, 200);
    const unchanged = await request(app).get("/api/bookings/me").set("Authorization", owner);
    assert.equal(unchanged.body.bookings[0].totalMinor, 90000);
    assert.equal((await request(app).post(`${eventPath}/add-seats`).set("Authorization", authorization).send({ seats: 1 })).status, 403);
    assert.equal((await request(app).post(`${eventPath}/add-seats`).set("Authorization", adminAuth).send({ seats: -1 })).status, 400);
    const expanded = await request(app).post(`${eventPath}/add-seats`).set("Authorization", adminAuth).send({ seats: 3 });
    assert.equal(expanded.status, 200);
    assert.equal(expanded.body.event.availableSeats, 5);
    assert.equal((await request(app).delete(eventPath).set("Authorization", adminAuth)).status, 204);
    const afterDelete = await request(app).get("/api/events").set("Authorization", owner);
    assert.equal(afterDelete.body.events.some(item => item.code === "DOOR-RACE"), false);
    const history = await request(app).get("/api/bookings/me").set("Authorization", owner);
    assert.equal(history.body.bookings[0].event.code, "DOOR-RACE");
    assert.equal((await request(app).get("/api/events/search?minPriceMinor=10&maxPriceMinor=1").set("Authorization", owner)).status, 400);
    assert.equal((await request(app).get("/api/events/search?from=2030-01-02T00%3A00%3A00Z&to=2030-01-01T00%3A00%3A00Z").set("Authorization", owner)).status, 400);
    assert.equal((await request(app).get("/api/events/search?name=%2E%2A").set("Authorization", owner)).body.events.length, 0);
    assert.equal((await request(app).put("/api/events/invalid").set("Authorization", adminAuth).send({ priceMinor: 1 })).status, 400);
    assert.equal((await request(app).post("/api/events").set("Authorization", adminAuth).send({ ...event, priceMinor: -1 })).status, 400);
    const expiredToken = require("jsonwebtoken").sign({}, jwtSecret, {
      subject: response.body.user.id, issuer: "doorline", audience: "doorline-client", expiresIn: -1,
    });
    assert.equal((await request(app).get("/api/events").set("Authorization", `Bearer ${expiredToken}`)).status, 401);

    const eventDate = new Date(event.startsAt);
    const range = new URLSearchParams({ from: eventDate.toISOString(), to: eventDate.toISOString() });
    const dateMatch = await request(app).get(`/api/events/search?${range}`).set("Authorization", owner);
    assert.equal(dateMatch.status, 200);
    assert.deepEqual(dateMatch.body.events.map(item => item.code), ["DOOR-01"]);

    const database = mongoose.connection.db;
    const inventory = database.collection("events");
    const receipts = database.collection("bookings");
    const oldCount = await receipts.countDocuments();
    const { availableSeats } = await inventory.findOne({ code: event.code });
    await database.command({ collMod: "bookings", validator: {
      $jsonSchema: { required: ["deliberately_missing_test_field"] },
    } });
    try {
      const rolledBack = await request(app).post(`/api/events/${created.body.event.id}/book`)
        .set("Authorization", authorization).send({ tickets: 1 });
      assert.equal(rolledBack.status, 500);
      assert.equal((await inventory.findOne({ code: event.code })).availableSeats, availableSeats);
      assert.equal(await receipts.countDocuments(), oldCount);
    } finally {
      await database.command({ collMod: "bookings", validator: {} });
    }
    for (const tickets of [-1, 1.5, "2", null]) {
      const rejected = await request(app).post(`/api/events/${created.body.event.id}/book`).set("Authorization", authorization).send({ tickets });
      assert.equal(rejected.status, 400);
    }
    const tooMany = await request(app).post(`/api/events/${created.body.event.id}/book`).set("Authorization", authorization).send({ tickets: 13 });
    assert.equal(tooMany.status, 409);
    const oldEvent = await mongoose.connection.collection("events").findOne({ code: "DOOR-OLD" });
    const oldBooking = await request(app).post(`/api/events/${oldEvent._id}/book`).set("Authorization", authorization).send({ tickets: 1 });
    assert.equal(oldBooking.status, 409);
    const one = await request(app).post(`/api/events/${created.body.event.id}/book`).set("Authorization", authorization).send({ tickets: 1 });
    assert.equal(one.status, 201);
    assert.equal(one.body.booking.totalMinor, 45000);
    assert.equal(one.body.booking.event.availableSeats, 11);
    assert.equal((await request(app).delete(`/api/events/${created.body.event.id}`).set("Authorization", adminAuth)).status, 409);
    assert.equal((await request(app).put(`/api/events/${created.body.event.id}`).set("Authorization", adminAuth).send({ startsAt: past.startsAt })).status, 200);
    assert.equal((await request(app).post(`/api/bookings/${one.body.booking.id}/cancel`).set("Authorization", authorization)).status, 409);
    const lateBooking = await request(app).get("/api/bookings/me").set("Authorization", authorization);
    assert.equal(lateBooking.body.bookings.find(item => item.id === one.body.booking.id).status, "confirmed");
    assert.equal((await mongoose.connection.collection("events").findOne({ code: event.code })).availableSeats, 11);
    const nearLimit = await request(app).post("/api/events").set("Authorization", adminAuth).send({
      ...event, code: "CAPACITY", availableSeats: 999999,
    });
    assert.equal(nearLimit.status, 201);
    const capacityPath = `/api/events/${nearLimit.body.event.id}`;
    const reserved = await request(app).post(`${capacityPath}/book`).set("Authorization", authorization).send({ tickets: 2 });
    assert.equal(reserved.status, 201);
    assert.equal((await request(app).put(capacityPath).set("Authorization", authorization).send({ priceMinor: 1 })).status, 403);
    assert.equal((await request(app).delete(capacityPath).set("Authorization", authorization)).status, 403);
    assert.equal((await request(app).put(capacityPath).set("Authorization", adminAuth).send({ availableSeats: 1 })).status, 400);
    for (const seats of ["1", 1.5, 0]) {
      assert.equal((await request(app).post(`${capacityPath}/add-seats`).set("Authorization", adminAuth).send({ seats })).status, 400);
    }
    const atLimit = await request(app).post(`${capacityPath}/add-seats`).set("Authorization", adminAuth).send({ seats: 1 });
    assert.equal(atLimit.status, 200);
    assert.equal(atLimit.body.event.availableSeats, 999998);
    const overflow = await request(app).post(`${capacityPath}/add-seats`).set("Authorization", adminAuth).send({ seats: 1 });
    assert.equal(overflow.status, 409, "Confirmed bookings must count toward event capacity");
    assert.equal(overflow.body.error.code, "SEAT_LIMIT");
    const restoredToLimit = await request(app).post(`/api/bookings/${reserved.body.booking.id}/cancel`).set("Authorization", authorization);
    assert.equal(restoredToLimit.status, 200);
    assert.equal(restoredToLimit.body.booking.event.availableSeats, 1000000);
    const unsafeImage = await request(app).put(capacityPath).set("Authorization", adminAuth).send({
      imageUrl: "javascript:alert(1)",
    });
    assert.equal(unsafeImage.status, 400);
    const imageUrl = "https://assets.example.test/live-stage.webp";
    const imaged = await request(app).put(capacityPath).set("Authorization", adminAuth).send({ imageUrl });
    assert.equal(imaged.status, 200);
    assert.equal(imaged.body.event.imageUrl, imageUrl);
    const imageListing = await request(app).get("/api/events").set("Authorization", authorization);
    assert.equal(imageListing.body.events.find(item => item.id === nearLimit.body.event.id).imageUrl, imageUrl);
    const clearedImage = await request(app).put(capacityPath).set("Authorization", adminAuth).send({ imageUrl: null });
    assert.equal(clearedImage.status, 200);
    assert.equal(clearedImage.body.event.imageUrl, null);
  } finally {
    await mongoose.disconnect();
    await replica.stop();
  }
}

verifyRegistration().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
