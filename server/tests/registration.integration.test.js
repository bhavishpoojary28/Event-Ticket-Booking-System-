const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");

test("registration persists an ordinary customer and rejects duplicate email", () => {
  const run = spawnSync(process.execPath, [resolve(__dirname, "registration.integration.cjs")], {
    encoding: "utf8",
    timeout: 120000,
    windowsHide: true,
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(run.stderr || run.stdout);
});
