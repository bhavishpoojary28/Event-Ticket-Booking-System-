const { spawnSync } = require("node:child_process");
const { resolve } = require("node:path");

test("authentication, event administration, and booking rules hold against a real replica set", () => {
  const run = spawnSync(process.execPath, [resolve(__dirname, "registration.integration.cjs")], {
    encoding: "utf8",
    timeout: 120000,
    windowsHide: true,
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(run.stderr || run.stdout);
});

