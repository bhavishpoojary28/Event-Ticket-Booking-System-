import jwt from "jsonwebtoken";

const issuer = "doorline";
const audience = "doorline-client";

export function createAccessTokens(secret: string) {
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT signing key must contain at least 32 bytes.");
  }

  return {
    issue(accountId: string): string {
      return jwt.sign({}, secret, {
        algorithm: "HS256",
        issuer,
        audience,
        subject: accountId,
        expiresIn: "1h",
      });
    },
    verify(token: string): string | null {
      try {
        const claims = jwt.verify(token, secret, { algorithms: ["HS256"], issuer, audience });
        if (typeof claims === "string" || typeof claims.sub !== "string") return null;
        if (typeof claims.exp !== "number" || !/^[a-f0-9]{24}$/i.test(claims.sub)) return null;
        return claims.sub;
      } catch {
        return null;
      }
    },
  };
}
