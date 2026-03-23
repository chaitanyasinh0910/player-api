const express = require('express');
const router = express.Router();

const Player = require('../models/Player');

// Public endpoints (no JWT required), compatible with stat-strat-server-main:
// GET /api/players
// GET /api/players/:id
router.get('/', async (req, res) => {
  try {
    const { pos, search, team, sort, order, limit } = req.query;

    const filter = {};
    if (pos && pos !== 'All') {
      filter.position = { $regex: String(pos), $options: 'i' };
    }
    if (team) {
      filter.team = String(team).toUpperCase();
    }
    if (search) {
      filter.name = { $regex: String(search), $options: 'i' };
    }

    let sortObj = { 'projections.fpts': -1 };
    if (sort) {
      const sortKey = String(sort).toLowerCase();
      const sortOrder = order === 'asc' ? 1 : -1;

      const fieldMap = {
        fpts: 'projections.fpts',
        hr: 'projections.hr',
        avg: 'projections.avg',
        rbi: 'projections.rbi',
        sb: 'projections.sb',
        obp: 'projections.obp',
        slg: 'projections.slg',
        r: 'projections.r',
        k: 'projections.k',
        name: 'name',
      };

      const dbField = fieldMap[sortKey] || `projections.${sortKey}`;
      sortObj = { [dbField]: sortOrder };
    }

    const maxResults = Math.min(parseInt(limit, 10) || 500, 2500);

    const players = await Player.find(filter).sort(sortObj).limit(maxResults).lean();
    const total = await Player.countDocuments(filter);

    res.json({
      data: players,
      meta: {
        total,
        returned: players.length,
      },
    });
  } catch (err) {
    console.error('listPlayers error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const playerId = parseInt(req.params.id, 10);
    if (Number.isNaN(playerId)) {
      return res.status(400).json({ error: 'Invalid player ID' });
    }

    const player = await Player.findOne({ playerId }).lean();
    if (!player) return res.status(404).json({ error: 'Player not found' });
    return res.json({ data: player });
  } catch (err) {
    console.error('getPlayer error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;

