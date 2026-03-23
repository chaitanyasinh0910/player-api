const express = require('express');
const router = express.Router();

const { authenticate } = require('../middleware/jwtAuth');
const Draft = require('../models/Draft');
const { getRankings } = require('../services/classification.service');

// All draft routes require JWT auth
router.use(authenticate);

// POST /api/drafts — create a new draft
router.post('/', async (req, res) => {
  try {
    const {
      name,
      league,
      draftStyle,
      format,
      teams,
      salaryCap,
      scoringWeights,
      rosterSlots,
    } = req.body;

    if (!name || !league) {
      return res.status(400).json({ error: 'name and league are required' });
    }

    const userId = req.user.userId;
    const draft = await Draft.create({
      userId,
      name,
      league,
      draftStyle: draftStyle || 'auction',
      format: format || 'h2h',
      teams: teams || 12,
      salaryCap: salaryCap || 260,
      budgetRemaining: salaryCap || 260,
      scoringWeights: scoringWeights || [],
      rosterSlots: rosterSlots || [],
      picks: [],
      status: 'setup',
    });

    return res.status(201).json({ data: draft });
  } catch (err) {
    console.error('createDraft error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/drafts — list drafts for current user
router.get('/', async (req, res) => {
  try {
    const drafts = await Draft.find({ userId: req.user.userId })
      .sort({ updatedAt: -1 })
      .select('-picks');
    return res.json({ data: drafts });
  } catch (err) {
    console.error('listDrafts error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/drafts/:id — draft details + picks
router.get('/:id', async (req, res) => {
  try {
    const draft = await Draft.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!draft) return res.status(404).json({ error: 'Draft not found' });
    return res.json({ data: draft });
  } catch (err) {
    console.error('getDraft error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/drafts/:id — update draft settings
router.put('/:id', async (req, res) => {
  try {
    const allowedFields = [
      'name',
      'league',
      'draftStyle',
      'format',
      'teams',
      'salaryCap',
      'scoringWeights',
      'rosterSlots',
      'status',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const draft = await Draft.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!draft) return res.status(404).json({ error: 'Draft not found' });
    return res.json({ data: draft });
  } catch (err) {
    console.error('updateDraft error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/drafts/:id/picks — add a pick
router.put('/:id/picks', async (req, res) => {
  try {
    const { playerId, playerName, position, price } = req.body;
    if (!playerId || !playerName || !position) {
      return res
        .status(400)
        .json({ error: 'playerId, playerName, and position are required' });
    }

    const draft = await Draft.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!draft) return res.status(404).json({ error: 'Draft not found' });

    if (draft.picks.some((p) => p.playerId === playerId)) {
      return res.status(409).json({ error: 'Player already drafted' });
    }

    const pickPrice = price || 0;
    if (draft.budgetRemaining < pickPrice) {
      return res.status(400).json({
        error: `Insufficient budget. Remaining: $${draft.budgetRemaining}, Price: $${pickPrice}`,
      });
    }

    draft.picks.push({
      playerId,
      playerName,
      position,
      price: pickPrice,
      pickNumber: draft.picks.length + 1,
    });

    draft.budgetRemaining -= pickPrice;
    await draft.save();

    return res.json({ data: draft });
  } catch (err) {
    console.error('addPick error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/drafts/:id/rankings — ranked players for this draft settings
router.get('/:id/rankings', async (req, res) => {
  try {
    const draft = await Draft.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!draft) return res.status(404).json({ error: 'Draft not found' });

    const rankings = await getRankings(draft.league, draft.scoringWeights);
    const draftedIds = new Set(draft.picks.map((p) => p.playerId));
    const available = rankings.filter((r) => !draftedIds.has(r.playerId));

    return res.json({
      data: available,
      meta: {
        total: rankings.length,
        available: available.length,
        drafted: draftedIds.size,
      },
    });
  } catch (err) {
    console.error('getDraftRankings error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;

