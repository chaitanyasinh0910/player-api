// models/Player.js
// IMPORTANT: This model is intentionally aligned to the Stat-Strat server schema.

const mongoose = require('mongoose');

const statsSchema = new mongoose.Schema(
  {
    ab: { type: Number, default: 0 },
    r: { type: Number, default: 0 },
    h: { type: Number, default: 0 },
    singles: { type: Number, default: 0 },
    doubles: { type: Number, default: 0 },
    triples: { type: Number, default: 0 },
    hr: { type: Number, default: 0 },
    rbi: { type: Number, default: 0 },
    bb: { type: Number, default: 0 },
    k: { type: Number, default: 0 },
    sb: { type: Number, default: 0 },
    cs: { type: Number, default: 0 },
    avg: { type: Number, default: 0 },
    obp: { type: Number, default: 0 },
    slg: { type: Number, default: 0 },
    fpts: { type: Number, default: 0 },
  },
  { _id: false }
);

const playerSchema = new mongoose.Schema(
  {
    playerId: { type: Number, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    position: { type: String, required: true, index: true },
    team: { type: String, required: true },

    stats2025: { type: statsSchema, default: null },
    stats3yr: { type: statsSchema, default: null },
    projections: { type: statsSchema, default: null },
  },
  { timestamps: true }
);

// Text index for name search (mirrors Stat-Strat)
playerSchema.index({ name: 'text' });

module.exports = mongoose.model('Player', playerSchema);