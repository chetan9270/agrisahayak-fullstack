const router = require('express').Router();
const farms = require('../controllers/farmController');
const advisory = require('../controllers/advisoryController');
const leaf = require('../controllers/leafController');
const voice = require('../controllers/voiceController');
const schemes = require('../controllers/schemeController');
const v = require('../middleware/validator');
const { authenticate, requireRole } = require('../middleware/auth');
const { loadOwnedFarm } = require('../middleware/farmAccess');
const { aiLimiter } = require('../middleware/rateLimiters');
const { imageUpload, audioUpload } = require('../middleware/upload');

router.use(authenticate, requireRole('farmer', 'admin'));

// ID validation and ownership check, run before anything else (including uploads).
const owned = [v.farmId, v.validate, loadOwnedFarm];

router.post('/', v.createFarm, v.validate, farms.create);
router.get('/', farms.list);
router.get('/:id', owned, farms.get);
router.patch('/:id', v.updateFarm, v.validate, farms.update);
router.delete('/:id', v.farmId, v.validate, farms.remove);

router.post('/:id/advisory', aiLimiter, owned, v.advisory, v.validate, advisory.create);
router.post('/:id/schemes/check', v.schemeCheck, v.validate, loadOwnedFarm, schemes.check);

router.post('/:id/leaf-analysis', aiLimiter, owned, leaf.ensureAvailable, imageUpload,
  v.leafAnalysis, v.validate, leaf.create);
router.get('/:id/leaf-analyses', owned, leaf.list);
router.get('/:id/leaf-analyses/:analysisId', v.analysisId, v.validate, loadOwnedFarm, leaf.get);

router.post('/:id/voice-advisory', aiLimiter, owned, voice.ensureAvailable, audioUpload,
  v.voiceAdvisory, v.validate, voice.create);

module.exports = router;
