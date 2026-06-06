const db = require('../database');

const normalizeProductData = (productData) => ({
  sku: productData.sku || null,
  name: productData.name,
  description: productData.description || '',
  price: Number(productData.price || 0),
  cost_price: Number(productData.cost_price || 0),
  original_price: productData.original_price ? Number(productData.original_price) : Number(productData.price || 0),
  discount: Number(productData.discount || 0),
  rating: Number(productData.rating || 0),
  reviews: Number(productData.reviews || 0),
  image: productData.image || 'https://via.placeholder.com/200?text=Item',
  category_id: productData.category_id || null,
  supplier: productData.supplier || '',
  stock_quantity: Number(productData.stock_quantity || 0),
  reorder_level: Number(productData.reorder_level || 0),
  unit: productData.unit || 'pcs',
  location: productData.location || ''
});

class Product {
  static getAll() {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT p.*, c.name as category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        ORDER BY p.created_at DESC
      `, (err, rows) => err ? reject(err) : resolve(rows));
    });
  }

  static getById(id) {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT p.*, c.name as category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.id = ?
      `, [id], (err, row) => err ? reject(err) : resolve(row));
    });
  }

  static getByCategory(categoryId) {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT p.*, c.name as category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.category_id = ?
        ORDER BY p.created_at DESC
      `, [categoryId], (err, rows) => err ? reject(err) : resolve(rows));
    });
  }

  static search(query) {
    return new Promise((resolve, reject) => {
      const searchTerm = `%${query}%`;
      db.all(`
        SELECT p.*, c.name as category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.name LIKE ? OR p.description LIKE ? OR p.sku LIKE ? OR p.supplier LIKE ?
        ORDER BY p.created_at DESC
      `, [searchTerm, searchTerm, searchTerm, searchTerm], (err, rows) => err ? reject(err) : resolve(rows));
    });
  }

  static create(productData) {
    return new Promise((resolve, reject) => {
      const product = normalizeProductData(productData);
      db.run(`
        INSERT INTO products (sku, name, description, price, cost_price, original_price, discount, rating, reviews, image, category_id, supplier, stock_quantity, reorder_level, unit, location)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        product.sku,
        product.name,
        product.description,
        product.price,
        product.cost_price,
        product.original_price,
        product.discount,
        product.rating,
        product.reviews,
        product.image,
        product.category_id,
        product.supplier,
        product.stock_quantity,
        product.reorder_level,
        product.unit,
        product.location
      ], function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, ...product });
      });
    });
  }

  static update(id, productData) {
    return new Promise((resolve, reject) => {
      const product = normalizeProductData(productData);
      db.run(`
        UPDATE products
        SET sku = ?, name = ?, description = ?, price = ?, cost_price = ?, original_price = ?, discount = ?, rating = ?, reviews = ?, image = ?, category_id = ?, supplier = ?, stock_quantity = ?, reorder_level = ?, unit = ?, location = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        product.sku,
        product.name,
        product.description,
        product.price,
        product.cost_price,
        product.original_price,
        product.discount,
        product.rating,
        product.reviews,
        product.image,
        product.category_id,
        product.supplier,
        product.stock_quantity,
        product.reorder_level,
        product.unit,
        product.location,
        id
      ], function(err) {
        if (err) reject(err);
        else resolve({ id, ...product, updated: this.changes > 0 });
      });
    });
  }

  static adjustStock(id, quantityChange) {
    return new Promise((resolve, reject) => {
      db.run(`
        UPDATE products
        SET stock_quantity = stock_quantity + ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [quantityChange, id], function(err) {
        if (err) reject(err);
        else resolve({ id, adjusted: this.changes > 0, quantityChange });
      });
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
        if (err) reject(err);
        else resolve({ deleted: this.changes > 0 });
      });
    });
  }

  static getSummary() {
    return new Promise((resolve, reject) => {
      db.get(`
        SELECT
          COUNT(*) as total_items,
          COALESCE(SUM(stock_quantity), 0) as total_stock,
          COALESCE(SUM(stock_quantity * price), 0) as inventory_value,
          COALESCE(SUM(CASE WHEN stock_quantity <= reorder_level THEN 1 ELSE 0 END), 0) as low_stock_items
        FROM products
      `, (err, row) => err ? reject(err) : resolve(row));
    });
  }
}

module.exports = Product;
