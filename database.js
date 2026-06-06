const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'agrimarket.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    return;
  }

  console.log('Connected to SQLite database.');
  initializeDatabase();
});

function initializeDatabase() {
  db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON');

    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        image TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku TEXT UNIQUE,
        name TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL DEFAULT 0,
        cost_price REAL DEFAULT 0,
        original_price REAL,
        discount INTEGER DEFAULT 0,
        rating REAL DEFAULT 0,
        reviews INTEGER DEFAULT 0,
        image TEXT,
        category_id INTEGER,
        supplier TEXT,
        stock_quantity INTEGER NOT NULL DEFAULT 0,
        reorder_level INTEGER NOT NULL DEFAULT 5,
        unit TEXT DEFAULT 'pcs',
        location TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories (id)
      )
    `);

    migrateProductColumns();

    db.run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        total_price REAL NOT NULL,
        status TEXT DEFAULT 'completed',
        customer_name TEXT,
        payment_method TEXT DEFAULT 'cash',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (product_id) REFERENCES products (id)
      )
    `);

    migrateOrderColumns();

    db.run(`
      CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        supplier TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_cost REAL NOT NULL,
        total_cost REAL NOT NULL,
        invoice_number TEXT,
        payment_status TEXT DEFAULT 'paid',
        purchased_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        notes TEXT,
        FOREIGN KEY (product_id) REFERENCES products (id)
      )
    `);

    seedDatabase();
  });
}

function migrateProductColumns() {
  const columns = [
    ['sku', 'TEXT'],
    ['cost_price', 'REAL DEFAULT 0'],
    ['supplier', 'TEXT'],
    ['stock_quantity', 'INTEGER NOT NULL DEFAULT 0'],
    ['reorder_level', 'INTEGER NOT NULL DEFAULT 5'],
    ['unit', "TEXT DEFAULT 'pcs'"],
    ['location', 'TEXT'],
    ['updated_at', 'DATETIME DEFAULT CURRENT_TIMESTAMP']
  ];

  columns.forEach(([name, definition]) => {
    db.run(`ALTER TABLE products ADD COLUMN ${name} ${definition}`, (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error(`Error adding products.${name}:`, err.message);
      }
    });
  });
}

function migrateOrderColumns() {
  const columns = [
    ['customer_name', 'TEXT'],
    ['payment_method', "TEXT DEFAULT 'cash'"]
  ];

  columns.forEach(([name, definition]) => {
    db.run(`ALTER TABLE orders ADD COLUMN ${name} ${definition}`, (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error(`Error adding orders.${name}:`, err.message);
      }
    });
  });
}

function seedDatabase() {
  seedCategories(() => {
    seedProducts();
    seedAdminUser();
  });
}

function seedCategories(done) {
  db.get('SELECT COUNT(*) as count FROM categories', (err, row) => {
    if (err) {
      console.error('Error checking categories:', err.message);
      done();
      return;
    }

    if (row.count > 0) {
      done();
      return;
    }

    const categories = [
      { name: 'Seeds', image: 'https://via.placeholder.com/150?text=Seeds' },
      { name: 'Fertilizers', image: 'https://via.placeholder.com/150?text=Fertilizers' },
      { name: 'Tools', image: 'https://via.placeholder.com/150?text=Tools' },
      { name: 'Machinery', image: 'https://via.placeholder.com/150?text=Machinery' },
      { name: 'Produce', image: 'https://via.placeholder.com/150?text=Produce' },
      { name: 'Livestock', image: 'https://via.placeholder.com/150?text=Livestock' }
    ];

    const statement = db.prepare('INSERT INTO categories (name, image) VALUES (?, ?)');
    categories.forEach((category) => statement.run([category.name, category.image]));
    statement.finalize((finalizeErr) => {
      if (finalizeErr) console.error('Error seeding categories:', finalizeErr.message);
      else console.log('Seeded categories.');
      done();
    });
  });
}

function seedProducts() {
  db.get('SELECT COUNT(*) as count FROM products', (err, row) => {
    if (err) {
      console.error('Error checking products:', err.message);
      return;
    }

    if (row.count > 0) return;

    const products = [
      { sku: 'INV-SEED-001', name: 'Organic Seed Pack', description: 'Assorted certified seed starter pack.', price: 25, cost_price: 14, stock_quantity: 120, reorder_level: 25, unit: 'pack', supplier: 'GreenGrow Supply', location: 'Aisle A1', category_id: 1, image: 'https://via.placeholder.com/200?text=Seeds' },
      { sku: 'INV-FERT-002', name: 'NPK Fertilizer 50kg', description: 'Balanced fertilizer for field crops.', price: 45, cost_price: 31, stock_quantity: 42, reorder_level: 15, unit: 'bag', supplier: 'SoilMax Distributors', location: 'Warehouse B', category_id: 2, image: 'https://via.placeholder.com/200?text=Fertilizer' },
      { sku: 'INV-TOOL-003', name: 'Farm Tools Set', description: 'Durable hand tools for farm maintenance.', price: 120, cost_price: 78, stock_quantity: 18, reorder_level: 8, unit: 'set', supplier: 'ToolWorks', location: 'Aisle C3', category_id: 3, image: 'https://via.placeholder.com/200?text=Tools' },
      { sku: 'INV-MACH-004', name: 'Irrigation System', description: 'Modular drip irrigation kit.', price: 299, cost_price: 210, stock_quantity: 7, reorder_level: 5, unit: 'kit', supplier: 'AquaFarm', location: 'Warehouse D', category_id: 4, image: 'https://via.placeholder.com/200?text=Irrigation' },
      { sku: 'INV-PROD-005', name: 'Fresh Tomato Crate', description: 'Locally sourced tomatoes.', price: 18, cost_price: 11, stock_quantity: 60, reorder_level: 20, unit: 'crate', supplier: 'Valley Produce', location: 'Cold Room', category_id: 5, image: 'https://via.placeholder.com/200?text=Tomatoes' }
    ];

    const statement = db.prepare(`
      INSERT INTO products (sku, name, description, price, cost_price, original_price, discount, rating, reviews, image, category_id, supplier, stock_quantity, reorder_level, unit, location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    products.forEach((product) => {
      statement.run([
        product.sku,
        product.name,
        product.description,
        product.price,
        product.cost_price,
        product.price,
        0,
        4.5,
        0,
        product.image,
        product.category_id,
        product.supplier,
        product.stock_quantity,
        product.reorder_level,
        product.unit,
        product.location
      ]);
    });

    statement.finalize((finalizeErr) => {
      if (finalizeErr) console.error('Error seeding inventory products:', finalizeErr.message);
      else console.log('Seeded inventory products.');
    });
  });
}

function seedAdminUser() {
  db.get('SELECT COUNT(*) as count FROM users WHERE role = "admin"', (err, row) => {
    if (err) {
      console.error('Error checking admin user:', err.message);
      return;
    }

    if (row.count === 0) {
      const hashedPassword = bcrypt.hashSync('admin123', 10);
      db.run('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)', ['admin@agrimarket.com', hashedPassword, 'admin'], (insertErr) => {
        if (insertErr) console.error('Error creating admin user:', insertErr.message);
        else console.log('Created default admin user: admin@agrimarket.com / admin123');
      });
    }
  });
}

module.exports = db;
