const express = require('express');
const Purchase = require('../models/purchase');
const Product = require('../models/product');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

router.get('/', async (_req, res) => {
  try {
    const purchases = await Purchase.getAll();
    res.json({ purchases });
  } catch (error) {
    console.error('Get purchases error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.get('/summary/totals', async (_req, res) => {
  try {
    const summary = await Purchase.getSummary();
    res.json({ summary });
  } catch (error) {
    console.error('Get purchase summary error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { product_id, supplier, quantity, unit_cost } = req.body;
    if (!product_id || !supplier || !quantity || !unit_cost || Number(quantity) <= 0 || Number(unit_cost) < 0) {
      return res.status(400).json({ message: 'Product, supplier, quantity, and unit cost are required' });
    }

    const product = await Product.getById(product_id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const purchase = await Purchase.create({
      ...req.body,
      quantity: Number(quantity),
      unit_cost: Number(unit_cost)
    });
    await Product.adjustStock(product_id, Number(quantity));

    res.status(201).json({ purchase });
  } catch (error) {
    console.error('Create purchase error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await Purchase.delete(req.params.id);
    if (!result.deleted) return res.status(404).json({ message: 'Purchase not found' });
    res.json({ message: 'Purchase deleted successfully' });
  } catch (error) {
    console.error('Delete purchase error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
