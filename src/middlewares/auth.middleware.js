const { verifyAccessToken } = require("../utils/jwt");
const { error } = require("../utils/apiResponse");

const authenticate = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return error(res, 401, "Authentication required");
  }
  const token = header.slice(7).trim();
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    return next();
  } catch (_) {
    return error(res, 401, "Invalid or expired token");
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) return error(res, 401, "Authentication required");
    if (roles.length && !roles.includes(req.user.role)) {
      return error(res, 403, "Insufficient permissions");
    }
    return next();
  };
};

// Router-level guard: admins only, except for the HTTP methods listed in `except`.
//   router.use(requireAdmin())                             -> everything is admin-only
//   router.use(requireAdmin({ except: ["GET", "HEAD"] }))  -> public reads, admin writes
const requireAdmin = ({ except = [] } = {}) => {
  const checkAdmin = authorize("ADMIN");
  return (req, res, next) => {
    if (except.includes(req.method)) return next();
    return authenticate(req, res, () => checkAdmin(req, res, next));
  };
};

// Use after validation: the record always belongs to the logged-in user,
// whatever userId the client sent.
const setOwner = (req, _res, next) => {
  req.body.userId = req.user.id;
  next();
};

// Use after validation: drop fields the client is not allowed to set.
const stripFields = (...fields) => (req, _res, next) => {
  for (const field of fields) delete req.body[field];
  next();
};

module.exports = {
  authenticate,
  authorize,
  requireAdmin,
  setOwner,
  stripFields,
};
