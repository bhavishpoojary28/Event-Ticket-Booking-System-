const { spawnSync } = require("node:child_process");

const startup = `
  require("mongoose").connect = () => { throw new Error("NETWORK_ATTEMPT"); };
  require("express").application.listen = () => { throw new Error("LISTEN_ATTEMPT"); };
  require("./dist/server/server");
`;

test.each([
  [{}, "Set JWT_SECRET"],
  [{ JWT_SECRET: "short" }, "at least 32 bytes"],
  [{ JWT_SECRET: "test-only-signing-key-at-least-32-bytes", CLIENT_ORIGIN: "https://doorline.example/book" }, "CLIENT_ORIGIN must be"],
])("rejects invalid configuration before starting network resources", (values, message) => {
  const result = spawnSync(process.execPath, ["-e", startup], {
    env: {
      ...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }),
      MONGODB_URI: "mongodb://127.0.0.1:1/isolated_startup_test",
      CLIENT_ORIGIN: "http://localhost:5173",
      ...values,
    },
    encoding: "utf8",
    timeout: 20000,
    windowsHide: true,
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(message);
  expect(result.stderr).not.toMatch(/NETWORK_ATTEMPT|LISTEN_ATTEMPT/);
});

