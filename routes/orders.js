const express = require('express');
const Order = require('../models/order');
const Product = require('../models/product');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
  try {
    const orders = req.user.role === 'admin'
      ? await Order.getAll()
      : await Order.getByUserId(req.user.id);
    res.json({ orders });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.get('/summary/totals', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const summary = await Order.getSummary();
    res.json({ summary });
  } catch (error) {
    console.error('Get sales summary error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const order = await Order.getById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (req.user.role !== 'admin' && order.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json({ order });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { product_id, quantity, customer_name, payment_method, status = 'completed' } = req.body;
    const user_id = req.user.id;

    if (!product_id || !quantity || Number(quantity) <= 0) {
      return res.status(400).json({ message: 'Product ID and a positive quantity are required' });
    }

    const product = await Product.getById(product_id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (Number(product.stock_quantity || 0) < Number(quantity)) {
      return res.status(409).json({ message: 'Not enough stock available for this sale' });
    }

    const total_price = Number(product.price) * Number(quantity);
    const order = await Order.create({
      user_id,
      product_id,
      quantity: Number(quantity),
      total_price,
      status,
      customer_name,
      payment_method
    });

    if (status !== 'cancelled') {
      await Product.adjustStock(product_id, -Number(quantity));
    }

    res.status(201).json({ order });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.put('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ message: 'Status is required' });
    const order = await Order.updateStatus(req.params.id, status);
    res.json({ order });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const order = await Order.getById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (req.user.role !== 'admin' && order.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const result = await Order.delete(req.params.id);
    res.json({ message: 'Order deleted successfully', ...result });
  } catch (error) {
    console.error('Delete order error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
