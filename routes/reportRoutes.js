const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', reportController.getReport);
router.get('/export', reportController.exportReportCsv);

module.exports = router;
