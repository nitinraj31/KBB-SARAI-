const db = require('../database');

class Order {
  static getByUserId(userId) {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT o.*, p.name as product_name, p.image as product_image, p.sku as product_sku, u.email as user_email
        FROM orders o
        JOIN products p ON o.product_id = p.id
        JOIN users u ON o.user_id = u.id
        WHERE o.user_id = ?
        ORDER BY o.created_at DESC
      `, [userId], (err, rows) => err ? reject(err) : resolve(rows));
    });
  }

  static getById(id) {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT o.*, p.name as product_name, p.image as product_image, p.sku as product_sku, u.email as user_email
        FROM orders o
        JOIN products p ON o.product_id = p.id
        JOIN users u ON o.user_id = u.id
        WHERE o.id = ?
      `, [id], (err, row) => err ? reject(err) : resolve(row));
    });
  }

  static create(orderData) {
    return new Promise((resolve, reject) => {
      const {
        user_id,
        product_id,
        quantity,
        total_price,
        status = 'completed',
        customer_name = 'Walk-in customer',
        payment_method = 'cash'
      } = orderData;

      db.run(`
        INSERT INTO orders (user_id, product_id, quantity, total_price, status, customer_name, payment_method)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [user_id, product_id, quantity, total_price, status, customer_name, payment_method], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, user_id, product_id, quantity, total_price, status, customer_name, payment_method });
      });
    });
  }

  static updateStatus(id, status) {
    return new Promise((resolve, reject) => {
      db.run('UPDATE orders SET status = ? WHERE id = ?', [status, id], function(err) {
        if (err) reject(err);
        else resolve({ id, status, updated: this.changes > 0 });
      });
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM orders WHERE id = ?', [id], function(err) {
        if (err) reject(err);
        else resolve({ deleted: this.changes > 0 });
      });
    });
  }

  static getAll() {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT o.*, p.name as product_name, p.image as product_image, p.sku as product_sku, u.email as user_email
        FROM orders o
        JOIN products p ON o.product_id = p.id
        JOIN users u ON o.user_id = u.id
        ORDER BY o.created_at DESC
      `, (err, rows) => err ? reject(err) : resolve(rows));
    });
  }

  static getSummary() {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT
          COUNT(*) as total_sales,
          COALESCE(SUM(quantity), 0) as units_sold,
          COALESCE(SUM(total_price), 0) as sales_revenue
        FROM orders
        WHERE status != 'cancelled'
      `, (err, row) => err ? reject(err) : resolve(row));
    });
  }
}

module.exports = Order;
