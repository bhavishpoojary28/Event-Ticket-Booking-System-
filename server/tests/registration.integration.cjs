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
    const app = createApp();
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
  } finally {
    await mongoose.disconnect();
    await replica.stop();
  }
}

verifyRegistration().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
