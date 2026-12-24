const router = require('express').Router();
const health = require('../controllers/healthController');

router.get('/live', health.live);
router.get('/express', health.live);
router.get('/ready', health.ready);
router.get('/mongodb', health.mongodb);
router.get('/ai', health.ai);

module.exports = router;
