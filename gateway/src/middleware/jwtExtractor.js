const jwt = require('jsonwebtoken');

function jwtExtractor(req, res, next) {
  const authorizationHeader = req.headers.authorization;

  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    req.userId = null;
    return next();
  }

  const token = authorizationHeader.slice('Bearer '.length);

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId || decoded.id || null;
  } catch (error) {
    req.userId = null;
  }

  return next();
}

module.exports = jwtExtractor;
