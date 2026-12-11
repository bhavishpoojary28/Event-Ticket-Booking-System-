const jwt = require("jsonwebtoken");

const secret = "test-only-signing-key-long-enough-for-hmac";
const userId = "54759eb3c090d83494e2d804";

test("signed access tokens identify the account", () => {
  const { createAccessTokens } = require("../../dist/server/access-tokens");
  const tokens = createAccessTokens(secret);
  expect(tokens.verify(tokens.issue(userId))).toBe(userId);
});

test("rejects expired tokens, wrong issuers and tokens signed with other keys", () => {
  const { createAccessTokens } = require("../../dist/server/access-tokens");
  const tokens = createAccessTokens(secret);
  const claims = { sub: userId, iss: "doorline", aud: "doorline-client" };
  const expired = jwt.sign(claims, secret, { expiresIn: -1 });
  const wrongIssuer = jwt.sign({ ...claims, iss: "unrelated" }, secret, { expiresIn: 60 });
  const wrongKey = jwt.sign(claims, "different signing key", { expiresIn: 60 });
  for (const token of [expired, wrongIssuer, wrongKey]) {
    expect(tokens.verify(token)).toBeNull();
  }
});
