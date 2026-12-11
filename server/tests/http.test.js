const request = require("supertest");
const { createApp } = require("../../dist/server/app");

test("malformed JSON receives a safe structured error and security headers", async () => {
  const response = await request(createApp())
    .post("/api/auth/register")
    .type("json")
    .send('{"email":');
  expect(response.status).toBe(400);
  expect(response.body).toEqual({
    error: { code: "INVALID_JSON", message: "Request body must contain valid JSON." },
  });
  expect(response.headers["x-content-type-options"]).toBe("nosniff");
  expect(response.headers["x-powered-by"]).toBeUndefined();
});

test("unknown API paths use the same error envelope", async () => {
  const response = await request(createApp()).get("/api/unknown");
  expect(response.status).toBe(404);
  expect(response.body.error?.code).toBe("NOT_FOUND");
});
