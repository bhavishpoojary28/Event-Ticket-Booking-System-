const fs = require("node:fs");
const mongoose = require("mongoose");
const { Event } = require("../dist/server/event");

// Use the same event codes and venues as the browser demo. Prices below are rupees.
const listings = [
  ["LISTEN-24", "After Hours: Live Percussion", "Foundry Hall", "Concert", 1200, 100],
  ["GALLERY-15", "A Room for Light", "Fieldwork Gallery", "Exhibition", 450, 80],
  ["TECH-09", "Signals & Systems", "Assembly House", "Technology Conference", 1600, 150],
  ["COMEDY-03", "The Late Set", "Velvet Room", "Comedy", 700, 60],
  ["SCRIPT-08", "The Long Interval", "Main Stage", "Theatre", 850, 75],
  ["DERBY-02", "Floodlit Derby", "Riverside Arena", "Sports", 650, 200],
  ["PRINT-08", "Sunday Printroom", "Paper Mill Studio", "Workshop", 950, 40],
  ["OPEN-06", "Neighbourhood Open House", "Courtyard", "Community", 300, 50],
];

async function seed() {
  const db = mongoose.connection.db;
  if (db.databaseName !== "doorline") throw new Error("database");
  const hello = await db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") throw new Error("topology");
  const indexes = await Event.collection.indexes();
  if (!indexes.some(i => i.unique && i.key.code === 1 && Object.keys(i.key).length === 1)) {
    throw new Error("index");
  }

  // Start on a Monday at 18:30 IST, at least a week from now.
  const first = new Date();
  first.setUTCHours(13, 0, 0, 0);
  first.setUTCDate(first.getUTCDate() + 8 + (7 - first.getUTCDay()) % 7);

  return mongoose.connection.transaction(async session => {
    const added = [];
    for (const [i, [code, name, venue, category, price, availableSeats]] of listings.entries()) {
      // Never reset inventory, change dates or restore archived events on a rerun.
      if (await Event.exists({ $or: [{ code }, { name }] }).session(session)) continue;
      const startsAt = new Date(first.getTime() + i * 86400000);
      await new Event({
        code, name, venue: venue + ", Bengaluru", category, startsAt,
        priceMinor: price * 100, availableSeats,
      }).save({ session });
      added.push(name);
    }
    return added;
  });
}

async function main() {
  const uri = fs.readFileSync(0, "utf8").replace(/\r?\n$/, "");
  if (/^Added \d+ events\./i.test(uri)) throw new Error("example");
  const target = URL.parse(uri);
  if (!target || /[\s<>"']/.test(uri) || target.protocol !== "mongodb+srv:" || !target.hostname.endsWith(".mongodb.net") ||
      target.pathname !== "/doorline" || !target.username || !target.password) {
    throw new Error("database");
  }
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 15000 });
  const added = await seed();
  console.log(`Added ${added.length} events. Skipped ${listings.length - added.length} existing events.`);
  for (const name of added) console.log(name);
}

if (require.main === module) {
  main().finally(() => mongoose.disconnect()).catch(error => {
    const messages = new Map([
      ["example", "Sample output pasted. Run again and paste only the Atlas connection string."],
      ["database", "Use the full Atlas connection string with /doorline before the query string."],
      ["topology", "The database must support transactions."],
      ["index", "The events collection needs its unique code index."],
    ]);
    let reason = messages.get(error.message);
    if (!reason) {
      if (error.code === 18 || /authentication failed|bad auth/i.test(error.message)) reason = "Atlas authentication failed. Check the database password, percent encoding and authSource.";
      else if (error.code === 13) reason = "Atlas denied access. Check readWrite on doorline.";
      else if (error.name === "MongoParseError") reason = "Invalid MongoDB URI syntax. Check percent encoding.";
      else if (/querySrv|ENOTFOUND|EAI_AGAIN/i.test(error.message)) reason = "DNS lookup failed. Check the Atlas hostname and DNS connection.";
      else if (error.name === "MongooseServerSelectionError") reason = "Cannot reach a MongoDB server. Check network access and cluster availability.";
    }
    console.error(reason ?? "Import failed. No credentials displayed. Check the Atlas connection and events collection.");
    process.exitCode = 1;
  });
}

module.exports = { seed };
