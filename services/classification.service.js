const Player = require('../models/Player');

async function getRankings(_league, weights) {
  const players = await Player.find().lean();

  if (!players.length) return [];

  const weightMap = {};
  for (const w of weights || []) {
    if (w && typeof w.stat === 'string') {
      weightMap[w.stat.toLowerCase()] = Number(w.weight) || 0;
    }
  }

  function getBestStats(player) {
    return player.projections || player.stats2025 || player.stats3yr || null;
  }

  const ranked = [];
  for (const player of players) {
    const stats = getBestStats(player);
    if (!stats) continue;

    const statValues = {
      ab: stats.ab,
      r: stats.r,
      h: stats.h,
      singles: stats.singles,
      doubles: stats.doubles,
      triples: stats.triples,
      hr: stats.hr,
      rbi: stats.rbi,
      bb: stats.bb,
      k: stats.k,
      sb: stats.sb,
      cs: stats.cs,
      avg: stats.avg,
      obp: stats.obp,
      slg: stats.slg,
      fpts: stats.fpts,
    };

    let score = 0;
    if (!weights || weights.length === 0) {
      score = statValues.fpts;
    } else {
      for (const [stat, val] of Object.entries(statValues)) {
        if (weightMap[stat] !== undefined) {
          score += Number(val) * weightMap[stat];
        }
      }
    }

    const maxScore = 1000;
    const projectedValue = Math.max(1, Math.round((score / maxScore) * 60));

    ranked.push({
      playerId: player.playerId,
      name: player.name,
      position: player.position,
      team: player.team,
      score: Math.round(score * 10) / 10,
      projectedValue,
      stats: statValues,
    });
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

module.exports = { getRankings };

