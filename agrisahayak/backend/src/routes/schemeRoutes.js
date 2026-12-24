const router = require('express').Router();
const schemes = require('../controllers/schemeController');
const v = require('../middleware/validator');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/', schemes.list);
router.get('/:id', v.schemeId, v.validate, schemes.get);

module.exports = router;
