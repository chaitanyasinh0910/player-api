const mongoose = require('mongoose');

const pickSchema = new mongoose.Schema(
  {
    playerId: { type: Number, required: true },
    playerName: { type: String, required: true },
    position: { type: String, required: true },
    price: { type: Number, required: true, default: 0 },
    pickNumber: { type: Number, required: true },
  },
  { _id: false }
);

const draftSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    league: { type: String, required: true, trim: true },

    draftStyle: {
      type: String,
      enum: ['auction', 'snake', 'linear'],
      default: 'auction',
    },
    format: {
      type: String,
      enum: ['h2h', 'rotisserie'],
      default: 'h2h',
    },

    teams: { type: Number, default: 12 },
    salaryCap: { type: Number, default: 260 },
    budgetRemaining: { type: Number, default: 260 },

    scoringWeights: [
      {
        stat: { type: String, required: true },
        weight: { type: Number, required: true },
      },
    ],
    rosterSlots: [
      {
        position: { type: String, required: true },
        count: { type: Number, required: true },
      },
    ],

    picks: [pickSchema],
    status: {
      type: String,
      enum: ['setup', 'active', 'complete'],
      default: 'setup',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Draft', draftSchema);

