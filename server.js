require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const apiAuthRoutes = require('./routes/apiAuthRoutes');
const apiDraftRoutes = require('./routes/apiDraftRoutes');
const apiPlayerRoutes = require('./routes/apiPlayerRoutes');

const app = express();
app.use(cors());
app.use(express.json());

const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

mongoose.connect(mongoUri)
  .then(() => console.log("Connected to Player-API Database"))
  .catch(err => console.log(err));

app.get('/health', (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Stat-Strat compatible endpoints
app.use('/api/auth', apiAuthRoutes);
app.use('/api/drafts', apiDraftRoutes);
app.use('/api/players', apiPlayerRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Player API running on port ${PORT}`));