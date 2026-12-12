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
  } finally {
    await mongoose.disconnect();
    await replica.stop();
  }
}

verifyRegistration().catch(error => {
  console.error(error);
  process.exitCode = 1;
});


