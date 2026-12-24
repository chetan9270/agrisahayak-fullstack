const router = require('express').Router();
const schemes = require('../controllers/schemeController');
const v = require('../middleware/validator');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('admin'));
router.post('/', v.createScheme, v.validate, schemes.create);
router.patch('/:id', v.updateScheme, v.validate, schemes.update);
router.post('/:id/deactivate', v.schemeId, v.validate, schemes.deactivate);

module.exports = router;
