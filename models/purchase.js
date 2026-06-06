const db = require('../database');

class Purchase {
  static getAll() {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT pu.*, p.name as product_name, p.sku as product_sku
        FROM purchases pu
        JOIN products p ON pu.product_id = p.id
        ORDER BY pu.purchased_at DESC
      `, (err, rows) => err ? reject(err) : resolve(rows));
    });
  }

  static getById(id) {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT pu.*, p.name as product_name, p.sku as product_sku
        FROM purchases pu
        JOIN products p ON pu.product_id = p.id
        WHERE pu.id = ?
      `, [id], (err, row) => err ? reject(err) : resolve(row));
    });
  }

  static create(purchaseData) {
    return new Promise((resolve, reject) => {
      const {
        product_id,
        supplier,
        quantity,
        unit_cost,
        invoice_number = '',
        payment_status = 'paid',
        notes = ''
      } = purchaseData;
      const total_cost = Number(quantity) * Number(unit_cost);

      db.run(`
        INSERT INTO purchases (product_id, supplier, quantity, unit_cost, total_cost, invoice_number, payment_status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [product_id, supplier, quantity, unit_cost, total_cost, invoice_number, payment_status, notes], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, product_id, supplier, quantity, unit_cost, total_cost, invoice_number, payment_status, notes });
      });
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM purchases WHERE id = ?', [id], function(err) {
        if (err) reject(err);
        else resolve({ deleted: this.changes > 0 });
      });
    });
  }

  static getSummary() {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT
          COUNT(*) as total_purchases,
          COALESCE(SUM(quantity), 0) as units_purchased,
          COALESCE(SUM(total_cost), 0) as purchase_spend
        FROM purchases
      `, (err, row) => err ? reject(err) : resolve(row));
    });
  }
}

module.exports = Purchase;
