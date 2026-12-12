const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { execFileSync } = require("node:child_process");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { chromium } = require("playwright-core");
const { createApp } = require("../dist/server/app");
const { Event } = require("../dist/server/event");


async function main() {
  const replica = await MongoMemoryReplSet.create({
    binary: { version: "8.0.12", downloadDir: "node_modules/.cache/mongodb" }, replSet: { count: 1 },
  });
  let listener, browser;
  try {
    await mongoose.connect(replica.getUri(), { dbName: "doorline_browser_test" });
    await Event.insertMany([
      { code: "LISTEN-24", name: "After Hours: Live Percussion", venue: "Foundry Hall, Bengaluru", category: "Concert", startsAt: new Date(Date.now() + 4 * 86400000), priceMinor: 120000, availableSeats: 24 },
      { code: "GALLERY-15", name: "A Room for Light", venue: "Fieldwork Gallery, Bengaluru", category: "Exhibition", startsAt: new Date(Date.now() + 7 * 86400000), priceMinor: 45000, availableSeats: 18 },
      { code: "SCRIPT-08", name: "The Long Interval", venue: "Main Stage, Bengaluru", category: "Theatre", startsAt: new Date(Date.now() + 10 * 86400000), priceMinor: 80000, availableSeats: 0 },
    ]);
    execFileSync(process.execPath, [resolve("dist/server/seed-admin.js")], {
      env: {
        ...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }),
        MONGODB_URI: replica.getUri("doorline_browser_test"),
        ADMIN_NAME: "Doorline Browser Admin",
        ADMIN_EMAIL: "admin@example.test",
        ADMIN_PASSWORD: "isolated-test-password",
      },
      timeout: 20000,
      windowsHide: true,
    });

    const site = express();
    const api = createApp({ jwtSecret: "isolated-test-signing-secret-at-least-32-bytes" });
    site.use((req, res, next) => req.path.startsWith("/api/") ? api(req, res, next) : next());
    const dist = resolve("client/dist");
    site.use(express.static(dist));
    site.get(/.*/, (_req, res) => res.sendFile(resolve(dist, "index.html")));
    listener = await new Promise(resolve => {
      const server = site.listen(0, "127.0.0.1", () => resolve(server));
    });
    const url = `http://127.0.0.1:${listener.address().port}`;
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const issues = [];
    desktop.on("pageerror", error => issues.push(error.message));
    desktop.on("console", message => { if (message.type() === "error") issues.push(message.text()); });
    await desktop.goto(url);
    await desktop.getByRole("link", { name: "Create an account" }).click();
    await desktop.getByLabel("Full name").fill("Doorline Browser Customer");
    await desktop.getByLabel("Email address").fill("customer@example.test");
    await desktop.getByLabel("Password").fill("isolated-test-password");
    await desktop.getByRole("button", { name: "Create account" }).click();
    await desktop.waitForURL("**/login");
    await desktop.getByLabel("Email address").fill("customer@example.test");
    await desktop.getByLabel("Password").fill("isolated-test-password");
    await desktop.getByRole("button", { name: "Sign in" }).click();
    const discovery = desktop.getByRole("heading", { name: "Upcoming events." });
    await discovery.waitFor();
    await desktop.getByText("A Room for Light").waitFor();
    assert.equal(await desktop.getByRole("button", { name: "Book", exact: true }).last().isDisabled(), true);
    await desktop.screenshot({ path: "docs/screenshots/discovery.png", fullPage: true, animations: "disabled" });

    await desktop.getByRole("textbox", { name: "Search" }).fill("Foundry");
    await desktop.getByRole("button", { name: "Apply filters" }).click();
    await desktop.getByText("After Hours: Live Percussion").waitFor();
    await desktop.getByText("A Room for Light").waitFor({ state: "hidden" });
    await desktop.getByRole("button", { name: "Book", exact: true }).click();
    await desktop.getByLabel("Tickets").fill("2");
    await desktop.getByRole("button", { name: "Confirm booking" }).click();
    await desktop.getByRole("heading", { name: "Booking confirmed" }).waitFor();
    await desktop.getByText("2 tickets", { exact: true }).waitFor();
    await desktop.screenshot({ path: "docs/screenshots/confirmation.png", fullPage: true, animations: "disabled" });
    await desktop.getByRole("button", { name: "Close" }).click();
    await desktop.getByRole("button", { name: "Reset", exact: true }).click();
    await desktop.getByText("A Room for Light").waitFor();
    await desktop.getByRole("link", { name: "My bookings" }).click();
    await desktop.getByRole("button", { name: "Cancel booking" }).click();
    await desktop.getByRole("button", { name: "Confirm cancellation" }).click();
    await desktop.getByText("Cancelled", { exact: true }).waitFor();
    assert.equal(await desktop.getByRole("button", { name: "Cancel booking" }).isDisabled(), true);

    await desktop.reload();
    await desktop.getByText("Cancelled", { exact: true }).waitFor();
    assert.equal(await desktop.getByRole("link", { name: "Admin", exact: true }).count(), 0);
    await desktop.getByRole("link", { name: "Events", exact: true }).focus();
    await desktop.keyboard.press("Enter");
    await discovery.waitFor();
    await desktop.getByRole("button", { name: "Sign out" }).click();
    await desktop.waitForURL("**/login");

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    await mobile.goto(url);
    await mobile.getByLabel("Email address").fill("admin@example.test");
    await mobile.getByLabel("Password").fill("isolated-test-password");
    await mobile.getByRole("button", { name: "Sign in" }).click();
    await mobile.getByRole("heading", { name: "Upcoming events." }).waitFor();
    await mobile.getByText("A Room for Light").waitFor();
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await mobile.screenshot({ path: "docs/screenshots/mobile.png", fullPage: true, animations: "disabled" });
    await mobile.getByRole("link", { name: "Admin", exact: true }).click();
    await mobile.getByRole("heading", { name: "Manage events." }).waitFor();
    const row = mobile.getByRole("row").filter({ hasText: "A Room for Light" });
    await row.getByRole("button", { name: "Add seats" }).click();
    await mobile.getByLabel("Additional seats").fill("2");
    await mobile.getByRole("button", { name: "Save", exact: true }).click();
    await mobile.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal((await Event.findOne({ code: "GALLERY-15" })).availableSeats, 20);
    await mobile.getByRole("button", { name: "Create event" }).click();
    await mobile.getByLabel("Event name").fill("Test matinee");
    await mobile.getByLabel("Event code").fill("TEST-MAT");
    await mobile.getByLabel("Venue").fill("Test venue");
    await mobile.getByLabel("Category").fill("Theatre");
    await mobile.getByLabel("Starts at (local time)").fill("2030-12-12T19:30");
    await mobile.getByLabel("Ticket price").fill("300");
    await mobile.getByLabel("Available seats").fill("10");
    await mobile.getByRole("button", { name: "Save", exact: true }).click();
    const sample = mobile.getByRole("row").filter({ hasText: "Test matinee" });
    await sample.waitFor();
    await sample.getByRole("button", { name: "Edit", exact: true }).click();
    await mobile.getByLabel("Event name").fill("Test evening");
    await mobile.getByRole("button", { name: "Save", exact: true }).click();
    const edited = mobile.getByRole("row").filter({ hasText: "Test evening" });
    await edited.waitFor();
    await edited.getByRole("button", { name: "Delete", exact: true }).click();
    await mobile.getByRole("button", { name: "Confirm deletion" }).click();
    await edited.waitFor({ state: "detached" });
    assert.ok((await Event.findOne({ code: "TEST-MAT" })).archivedAt);
    assert.deepEqual(issues, []);
    console.log("Browser flow passed: registration, login, discovery, filters, booking, cancellation, mobile layout and administrator create, edit, seat addition and delete.");
  } finally {
    try { await browser?.close(); } finally {
      if (listener) await new Promise(resolve => listener.close(resolve));
      await mongoose.disconnect();
      await replica.stop();
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });



