const request = require("supertest");
const { createApp } = require("../../dist/server/app");

test("registration rejects an invalid email with a meaningful API error", async () => {
  const response = await request(createApp())
    .post("/api/auth/register")
    .send({ name: "Asha Rao", email: "invalid", password: "example-password" });
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe("INVALID_REGISTRATION");
});
