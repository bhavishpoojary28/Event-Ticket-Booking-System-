const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { execFileSync } = require("node:child_process");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { chromium } = require("playwright-core");
const { createApp } = require("../dist/server/app");
const { Event } = require("../dist/server/event");


const photos = [
  ["concert", "After Hours: Live Percussion"], ["exhibition", "A Room for Light"],
  ["conference", "Signals & Systems"], ["comedy", "The Late Set"], ["culture", "The Long Interval"],
  ["sports", "Floodlit Derby"], ["workshop", "Sunday Printroom"], ["default", "Neighbourhood Open House"],
];

function eventCard(page, title) {
  return page.locator(".event-card").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
}

async function verifyEventPhoto(page, category, title) {
  const card = eventCard(page, title);
  await card.getByRole("heading").scrollIntoViewIfNeeded();
  const photo = card.locator(`img[src="/event-photos/${category}.webp"]`);
  await photo.waitFor({ timeout: 5000 });
  assert.equal(await photo.evaluate(async image => {
    await image.decode();
    return image.naturalWidth > 0;
  }), true);
}

async function verifyDiscoveryPhotos(page) {
  for (const [category, title] of photos) await verifyEventPhoto(page, category, title);
  await page.evaluate(() => scrollTo(0, 0));
}

async function filterAndVerifyPhoto(page, category, title) {
  await page.getByRole("textbox", { name: "Search" }).fill(title);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await eventCard(page, "Neighbourhood Open House").waitFor({ state: "hidden" });
  await verifyEventPhoto(page, category, title);
}

async function verifyBookingDeadline(browser, url, session, startsAt) {
  const start = startsAt.getTime();
  for (const timezoneId of ["Asia/Kolkata", "America/Los_Angeles"]) {
    const page = await browser.newPage({ timezoneId });
    try {
      await page.addInitScript(session => sessionStorage.setItem("doorline-session", session), session);
      await page.clock.install({ time: new Date(start - 10_000) });
      await page.clock.pauseAt(new Date(start - 1));
      await page.goto(url);
      const card = eventCard(page, "After Hours: Live Percussion");
      const book = card.getByRole("button", { name: "Book", exact: true });
      await book.waitFor();
      assert.ok([timezoneId, "Asia/Calcutta"].includes(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)));
      assert.equal(await page.evaluate(() => Date.now()), start - 1);
      assert.equal(await book.isEnabled(), true, "Book must be enabled 1ms before start");

      await page.clock.runFor(1);
      assert.equal(await page.evaluate(() => Date.now()), start);
      await card.getByRole("button", { name: "Book", exact: true, disabled: true }).waitFor({ timeout: 4000 })
        .catch(() => assert.fail(`Book stayed enabled at the event start in ${timezoneId}`));
      await page.clock.runFor(1);
      assert.equal(await book.isDisabled(), true, "Book must remain disabled after start");
      console.log(`Booking deadline verified in ${timezoneId} at 1ms before, exactly at and 1ms after start.`);
    } finally { await page.close(); }
  }
}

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
      { code: "TECH-09", name: "Signals & Systems", venue: "Assembly House, Bengaluru", category: "Technology conference", startsAt: new Date(Date.now() + 8 * 86400000), priceMinor: 160000, availableSeats: 45 },
      { code: "COMEDY-03", name: "The Late Set", venue: "Velvet Room, Bengaluru", category: "Comedy", startsAt: new Date(Date.now() + 9 * 86400000), priceMinor: 70000, availableSeats: 12, imageUrl: "https://images.example.test/broken.webp" },
      { code: "SCRIPT-08", name: "The Long Interval", venue: "Main Stage, Bengaluru", category: "Theatre", startsAt: new Date(Date.now() + 10 * 86400000), priceMinor: 80000, availableSeats: 0 },
      { code: "DERBY-02", name: "Floodlit Derby", venue: "Riverside Arena, Bengaluru", category: "Sports", startsAt: new Date(Date.now() + 11 * 86400000), priceMinor: 65000, availableSeats: 2 },
      { code: "PRINT-08", name: "Sunday Printroom", venue: "Paper Mill Studio, Bengaluru", category: "Workshop", startsAt: new Date(Date.now() + 12 * 86400000), priceMinor: 95000, availableSeats: 8 },
      { code: "OPEN-06", name: "Neighbourhood Open House", venue: "Courtyard, Bengaluru", category: "Open house", startsAt: new Date(Date.now() + 13 * 86400000), priceMinor: 25000, availableSeats: 6, imageUrl: "https://images.example.test/broken.webp" },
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
    await desktop.route("https://images.example.test/**", route => route.fulfill({ contentType: "image/webp", body: "unreadable test image" }));
    await desktop.goto(url);
    await desktop.screenshot({ path: "docs/screenshots/authentication.png", fullPage: true, animations: "disabled" });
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
    const session = await desktop.evaluate(() => sessionStorage.getItem("doorline-session"));
    const deadlineEvent = await Event.findOne({ code: "LISTEN-24" }).orFail();
    await verifyBookingDeadline(browser, url, session, deadlineEvent.startsAt);
    await desktop.getByText("A Room for Light").waitFor();
    assert.equal(await eventCard(desktop, "The Long Interval").getByRole("button", { name: "Book" }).isDisabled(), true);
    await verifyDiscoveryPhotos(desktop);
    await desktop.screenshot({ path: "docs/screenshots/discovery.png", fullPage: true, animations: "disabled" });

    await desktop.reload();
    await verifyDiscoveryPhotos(desktop);
    await filterAndVerifyPhoto(desktop, "sports", "Floodlit Derby");
    await desktop.getByRole("button", { name: "Book", exact: true }).click();
    await desktop.getByLabel("Tickets").fill("2");
    await desktop.getByRole("button", { name: "Confirm booking" }).click();
    await desktop.getByRole("heading", { name: "Booking confirmed" }).waitFor();
    await desktop.getByText("2 tickets", { exact: true }).waitFor();
    await desktop.screenshot({ path: "docs/screenshots/confirmation.png", fullPage: true, animations: "disabled" });
    await desktop.getByRole("button", { name: "Close" }).click();
    await verifyEventPhoto(desktop, "sports", "Floodlit Derby");
    await desktop.getByRole("button", { name: "Reset", exact: true }).click();
    await desktop.getByText("A Room for Light").waitFor();
    await desktop.getByRole("link", { name: "My bookings" }).click();
    await desktop.getByRole("button", { name: "Cancel booking" }).waitFor();
    await desktop.screenshot({ path: "docs/screenshots/booking-history.png", fullPage: true, animations: "disabled" });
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
    await verifyDiscoveryPhotos(desktop);
    await desktop.getByRole("button", { name: "Sign out" }).click();
    await desktop.waitForURL("**/login");

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    await mobile.route("https://images.example.test/**", route => route.fulfill({ contentType: "image/webp", body: "unreadable test image" }));
    await mobile.goto(url);
    await mobile.screenshot({ path: "docs/screenshots/mobile-authentication.png", fullPage: true, animations: "disabled" });
    await mobile.getByLabel("Email address").fill("admin@example.test");
    await mobile.getByLabel("Password").fill("isolated-test-password");
    await mobile.getByRole("button", { name: "Sign in" }).click();
    await mobile.getByRole("heading", { name: "Upcoming events." }).waitFor();
    await mobile.getByText("A Room for Light").waitFor();
    assert.deepEqual(await mobile.evaluate(() => [...document.querySelectorAll("main, main *")].filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.right > innerWidth + 1;
    }).map(element => [element.tagName, element.className, Math.round(element.getBoundingClientRect().right)])), []);
    await verifyDiscoveryPhotos(mobile);
    await mobile.screenshot({ path: "docs/screenshots/mobile.png", fullPage: true, animations: "disabled" });
    const adminDesktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await adminDesktop.goto(url);
    await adminDesktop.getByLabel("Email address").fill("admin@example.test");
    await adminDesktop.getByLabel("Password").fill("isolated-test-password");
    await adminDesktop.getByRole("button", { name: "Sign in" }).click();
    await adminDesktop.getByRole("link", { name: "Admin", exact: true }).click();
    await adminDesktop.getByRole("row").filter({ hasText: "A Room for Light" }).waitFor();
    await adminDesktop.screenshot({ path: "docs/screenshots/admin.png", fullPage: true, animations: "disabled" });

    await mobile.reload();
    await verifyDiscoveryPhotos(mobile);
    await filterAndVerifyPhoto(mobile, "workshop", "Sunday Printroom");
    await eventCard(mobile, "Sunday Printroom").getByRole("button", { name: "Book" }).click();
    await mobile.getByRole("button", { name: "Confirm booking" }).click();
    await mobile.getByRole("heading", { name: "Booking confirmed" }).waitFor();
    assert.equal(await mobile.locator(".ticket-reveal").evaluate(element => getComputedStyle(element).animationName), "none");
    await mobile.screenshot({ path: "docs/screenshots/mobile-confirmation.png", animations: "disabled" });
    await mobile.getByRole("button", { name: "Close" }).click();
    await verifyEventPhoto(mobile, "workshop", "Sunday Printroom");
    await mobile.getByRole("link", { name: "My bookings" }).click();
    await mobile.getByRole("button", { name: "Cancel booking" }).click();
    await mobile.getByRole("button", { name: "Confirm cancellation" }).click();
    await mobile.getByText("Cancelled", { exact: true }).waitFor();
    await mobile.getByRole("link", { name: "Events", exact: true }).click();
    await verifyDiscoveryPhotos(mobile);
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
    await mobile.getByLabel("Image URL (optional)").fill("https://images.example.test/test.webp");
    await mobile.getByLabel("Starts at (local time)").fill("2030-12-12T19:30");
    await mobile.getByLabel("Ticket price").fill("300");
    await mobile.getByLabel("Available seats").fill("10");
    await mobile.getByRole("button", { name: "Save", exact: true }).click();
    const sample = mobile.getByRole("row").filter({ hasText: "Test matinee" });
    await sample.waitFor();
    assert.equal((await Event.findOne({ code: "TEST-MAT" })).imageUrl, "https://images.example.test/test.webp");
    await sample.getByRole("button", { name: "Edit", exact: true }).click();
    await mobile.getByLabel("Event name").fill("Test evening");
    await mobile.getByLabel("Image URL (optional)").fill("");
    await mobile.getByRole("button", { name: "Save", exact: true }).click();
    const edited = mobile.getByRole("row").filter({ hasText: "Test evening" });
    await edited.waitFor();
    assert.equal((await Event.findOne({ code: "TEST-MAT" })).imageUrl, null);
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
