# Player API (MLB League Leaders)

`player_api` is a Node/Express + MongoDB service that serves MLB players using a **Stat-Strat compatible MongoDB schema**. It supports **JWT authentication** for drafts and public access for player listing.

## Folder structure

```text
player_api/
├── .env
├── package.json
├── server.js
├── middleware/
│   └── jwtAuth.js
├── models/
│   ├── Draft.js
│   ├── Player.js
│   └── User.js
├── routes/
│   ├── apiAuthRoutes.js
│   ├── apiDraftRoutes.js
│   └── apiPlayerRoutes.js
└── scripts/
    └── seed.js
```

## Environment variables (`.env`)

Create `player_api/.env` with:

```env
PORT=5050
MONGODB_URI=mongodb://127.0.0.1:27017/diamondlogic
JWT_SECRET=change_me_to_a_long_random_secret
```

- **`PORT`**: Express listen port.
- **`MONGODB_URI`**: MongoDB connection string.
- **`JWT_SECRET`**: Used to sign/verify JWT tokens for `/api/*` endpoints.

## Install & run

From `player_api/`:

```bash
npm install
node server.js
```

When running, you should see:

```text
Player API running on port <PORT>
Connected to Player-API Database
```

### Common macOS note (port 5000)

On some Macs, port `5000` can be taken by system services (AirPlay). If requests to `localhost:5000` behave oddly, set `PORT=5050` (or another open port) in `.env` and restart the server.

## Data model

### Player (`models/Player.js`)

Each document is a **single Stat-Strat player record** (compatible with `stat-strat-server-main`):

- **Identity**: `playerId` (number), `name`, `position` (single string), `team`
- **Stats sets** (optional): `stats2025`, `stats3yr`, `projections`
- Each stats set contains:
  - `ab, r, h, singles, doubles, triples, hr, rbi, bb, k, sb, cs, avg, obp, slg, fpts`

## Auth (JWT)

This service authenticates users with JWT:

- **Send JWT as**: `Authorization: Bearer <token>`
- **Protected endpoints**: drafts routes (`/api/drafts/*`) and rankings

## CSV format (required columns)

The seeder is designed for the CSV format used by `stat-strat-server-main/data/*.csv`.

Required header:

```text
Player,AB,R,H,1B,2B,3B,HR,RBI,BB,K,SB,CS,AVG,OBP,SLG,FPTS
```

`Player` column format:
- `Name <POSITION_CODES> | TEAM`
- Example: `"Shohei Ohtani U,P | LAD"`

## Seeding the database (`scripts/seed.js`)

`seed.js` reads a CSV file, maps rows into the `Player` schema, and inserts them into MongoDB.

### Commands

Seed 2025 stats (example):

```bash
node scripts/seed.js "/path/to/2025-player-NL-stats.csv" --target=2025 --reset
```

- Seed additional sets (optional) without resetting:

```bash
node scripts/seed.js "/path/to/3Year-average-NL-stats.csv" --target=3yr
node scripts/seed.js "/path/to/projections-NL.csv" --target=projections
```

- **`--reset` / `--clear`**: clears the `players` collection before inserting.

## Data preparation

This repo’s `scripts/seed.js` expects CSVs in the **Stat-Strat** format:
`Player,AB,R,H,1B,2B,3B,HR,RBI,BB,K,SB,CS,AVG,OBP,SLG,FPTS`.

Use the CSVs from `stat-strat-server-main/data/` (recommended), or generate your own CSVs with the exact same header/format.

## Endpoints

### `GET /health` (no auth)

Returns `{ status: "ok", timestamp: ... }`.

### Auth (`/api/auth`) — public register/login, JWT-protected `me`

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me` (requires `Authorization: Bearer <token>`)

### Players (`/api/players`) — public

- `GET /api/players` with query params:
  - `pos` (optional)
  - `search` (optional)
  - `team` (optional)
  - `sort` and `order` (optional)
  - `limit` (optional, default 500)
- `GET /api/players/:id`

### Drafts (`/api/drafts`) — JWT required

- `POST /api/drafts`
- `GET /api/drafts`
- `GET /api/drafts/:id`
- `PUT /api/drafts/:id`
- `PUT /api/drafts/:id/picks`
- `GET /api/drafts/:id/rankings`

## Troubleshooting

- **MongoParseError: Invalid scheme**
  - Your `MONGODB_URI` must start with `mongodb://` or `mongodb+srv://`.

- **Seeding overwrites a specific stats set**
  - Use `--reset` only when you want to clear the collection. Subsequent seeds should omit `--reset` to merge stats sets (they update `stats2025` / `stats3yr` / `projections` fields).

- **`curl localhost:5000` returns unexpected 403 / Apple headers**
  - A system service may already be listening on 5000. Change `PORT` in `.env` (e.g. `5050`) and restart.

