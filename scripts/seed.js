const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const csv = require('csv-parser');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const Player = require('../models/Player');

// Expected Stat-Strat CSV format (from stat-strat-server-main/data/*.csv):
// Player,AB,R,H,1B,2B,3B,HR,RBI,BB,K,SB,CS,AVG,OBP,SLG,FPTS
//
// Where "Player" is like: "Shohei Ohtani U,P | LAD"
const CSV_PATH = process.argv[2] || path.join(__dirname, '2025-player-NL-stats.csv');

const TARGET_ARG = process.argv.find((a) => a.startsWith('--target='));
// Allowed: 2025 | 3yr | projections
const TARGET = (TARGET_ARG ? TARGET_ARG.split('=')[1] : '2025').toLowerCase();

const targetField =
  TARGET === '2025' ? 'stats2025' : TARGET === '3yr' ? 'stats3yr' : 'projections';

const RESET = process.argv.includes('--reset') || process.argv.includes('--clear');

function num(v, def = 0) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : def;
}

function parsePlayerField(playerFieldRaw) {
  const playerField = String(playerFieldRaw || '').trim();
  if (!playerField) return null;

  const pipeIdx = playerField.lastIndexOf(' | ');
  if (pipeIdx === -1) return null;

  const nameAndPos = playerField.substring(0, pipeIdx).trim();
  const team = playerField.substring(pipeIdx + 3).trim();

  // Matches Stat-Strat allowed position codes.
  const posRegex =
    /\s+((?:OF|SS|1B|2B|3B|C|DH|P|SP|RP|U)(?:,(?:OF|SS|1B|2B|3B|C|DH|P|SP|RP|U))*)$/;
  const match = nameAndPos.match(posRegex);
  if (!match || !match.index && match.index !== 0) return null;

  const position = match[1];
  const name = nameAndPos.substring(0, match.index).trim();

  return { name, position, team };
}

function parseStats(row) {
  return {
    ab: num(row.AB),
    r: num(row.R),
    h: num(row.H),
    singles: num(row['1B']),
    doubles: num(row['2B']),
    triples: num(row['3B']),
    hr: num(row.HR),
    rbi: num(row.RBI),
    bb: num(row.BB),
    k: num(row.K),
    sb: num(row.SB),
    cs: num(row.CS),
    avg: num(row.AVG),
    obp: num(row.OBP),
    slg: num(row.SLG),
    fpts: num(row.FPTS),
  };
}

async function connectToMongo() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not set in .env. Add a valid MongoDB connection string.');
  }

  await mongoose.connect(uri);
}

async function seed() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`CSV file not found at ${CSV_PATH}`);
    process.exit(1);
  }

  console.log(`Connecting to MongoDB (target field: ${targetField})...`);
  await connectToMongo();
  console.log('Connected.');

  if (RESET) {
    console.log('Reset enabled: clearing existing players collection...');
    await Player.deleteMany({});
  }

  // Load existing mapping so we can merge 3yr/projections without changing playerId.
  const keyToId = new Map();
  let nextPlayerId = 1;
  if (!RESET) {
    const existing = await Player.find({}, { playerId: 1, name: 1, team: 1 }).lean();
    for (const p of existing) {
      keyToId.set(`${p.name}|${p.team}`, p.playerId);
      if (p.playerId >= nextPlayerId) nextPlayerId = p.playerId + 1;
    }
  }

  const inserts = [];
  const updates = [];
  let parsed = 0;
  let skipped = 0;

  await new Promise((resolve, reject) => {
    fs.createReadStream(CSV_PATH)
      .pipe(csv())
      .on('data', (row) => {
        parsed++;
        const parsedPlayer = parsePlayerField(row.Player);
        if (!parsedPlayer) {
          skipped++;
          return;
        }

        const { name, position, team } = parsedPlayer;
        const stats = parseStats(row);
        const key = `${name}|${team}`;

        const existingId = keyToId.get(key);
        if (existingId) {
          updates.push({
            updateOne: {
              filter: { playerId: existingId },
              update: {
                $set: {
                  name,
                  position,
                  team,
                  [targetField]: stats,
                },
              },
            },
          });
          return;
        }

        const playerId = nextPlayerId++;
        keyToId.set(key, playerId);
        inserts.push({
          playerId,
          name,
          position,
          team,
          [targetField]: stats,
        });
      })
      .on('end', () => resolve())
      .on('error', (err) => reject(err));
  });

  if (inserts.length > 0) {
    console.log(`Inserting ${inserts.length} new players...`);
    await Player.insertMany(inserts, { ordered: false });
  }

  if (updates.length > 0) {
    console.log(`Updating ${updates.length} existing players...`);
    await Player.bulkWrite(updates);
  }

  console.log(
    `Seed complete. CSV rows: ${parsed}, skipped: ${skipped}, inserted: ${inserts.length}, updated: ${updates.length}.`
  );
  await mongoose.disconnect().catch(() => {});
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exitCode = 1;
});

