const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stockController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/transactions', stockController.getTransactions);
router.post('/in', stockController.stockIn);
router.post('/out', stockController.stockOut);

module.exports = router;
