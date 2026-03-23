const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = header.split(' ')[1];
  const secret = process.env.JWT_SECRET || process.env.ADMIN_SECRET;

  if (!secret) {
    return res.status(500).json({ error: 'JWT_SECRET is not configured on server' });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded; // { userId, email }
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { authenticate };

