const store = require('../services/store');

async function getAnalytics(req, res, next) {
  try {
    const analytics = await store.getAdminAnalytics();
    res.json(analytics);
  } catch (err) {
    next(err);
  }
}

module.exports = { getAnalytics };
