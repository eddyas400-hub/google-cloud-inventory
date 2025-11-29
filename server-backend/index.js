require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

// Read secrets from Cloud Run mounted secret file if it exists
const secretsPath = '/etc/secrets/config';
if (fs.existsSync(secretsPath)) {
  try {
    const secretData = fs.readFileSync(secretsPath, 'utf8');
    console.log('Secret file exists, content length:', secretData.length);
    console.log('Raw secret content:', secretData.substring(0, 200) + '...'); // First 200 chars
    const secrets = JSON.parse(secretData);
    console.log('Successfully parsed secrets:', Object.keys(secrets));
    // Set environment variables from the secret JSON
    Object.keys(secrets).forEach(key => {
      process.env[key] = secrets[key];
    });
    console.log('Database config set - Host:', process.env.DB_HOST || 'NOT SET', 'Port:', process.env.DB_PORT || 'NOT SET');
  } catch (error) {
    console.error('Error reading secrets file:', error.message);
    console.log('Attempting to list files in secrets directory:');
    try {
      const dirContents = fs.readdirSync('/etc/secrets/');
      console.log('Files in /etc/secrets/:', dirContents);
      // If secrets are mounted as individual files instead of JSON
      if (dirContents.includes('config')) {
        console.log('Config file exists, trying to read it:', fs.readFileSync('/etc/secrets/config', 'utf8').substring(0, 200));
      }
    } catch (dirError) {
      console.error('Error reading secrets directory:', dirError.message);
    }
  }
} else {
  console.log('Secrets file does not exist at:', secretsPath);
  console.log('Attempting to list files in secrets directory:');
  try {
    const dirContents = fs.readdirSync('/etc/secrets/');
    console.log('Files in /etc/secrets/:', dirContents);
  } catch (error) {
    console.error('Error reading secrets directory:', error.message);
  }
}

const app = express();
const port = process.env.PORT || 3031;

// JWT Secret - in production, use a strong secret from environment variables
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_here';

// Set up logging
const logDirectory = path.join(__dirname, 'logs');
if (!fs.existsSync(logDirectory)) {
  fs.mkdirSync(logDirectory);
}

const accessLogStream = fs.createWriteStream(path.join(logDirectory, 'access.log'), { flags: 'a' });

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Log HTTP requests to file
app.use(morgan('combined', { stream: accessLogStream }));

// Also log to console
app.use(morgan('dev'));

// Custom logging middleware for more detailed API logging
app.use((req, res, next) => {
  const originalSend = res.send;
  res.send = function(data) {
    // Log API calls with response status
    if (req.url.startsWith('/api/')) {
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} - Status: ${res.statusCode}`);
      if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} - Request body:`, req.body);
      }
    }
    originalSend.call(this, data);
  };
  next();
});

// Database Connection for Cloud Run with Cloud SQL
let dbConfig = {
  user: process.env.DB_USER || 'postgres',
  database: process.env.DB_NAME || 'stock_inventory',
  password: process.env.DB_PASSWORD || 'intragamma_p4ssword',
  port: process.env.DB_PORT || 5432,
};

// For Cloud SQL in Cloud Run, use the Unix socket path
if (process.env.DB_HOST && process.env.DB_HOST.startsWith('/cloudsql/')) {
  dbConfig.host = process.env.DB_HOST;
} else {
  // For local development
  dbConfig.host = process.env.DB_HOST || 'localhost';
}

const pool = new Pool(dbConfig);

// Note: Database connection testing is deferred to first use to avoid startup issues
pool.on('error', (err) => {
  console.error('Database connection error:', err);
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// --- ROUTES ---

// 1. GET ALL PRODUCTS
app.get('/api/products', async (req, res) => {
  console.log(`[${new Date().toISOString()}] GET /api/products - IP: ${req.ip}`);
  console.log('Database config being used - Host:', process.env.DB_HOST || 'NOT SET', 'Port:', process.env.DB_PORT || 'NOT SET', 'DB Name:', process.env.DB_NAME || 'NOT SET');
  try {
    const result = await pool.query('SELECT * FROM products ORDER BY updated_at DESC');
    // Map snake_case DB columns to camelCase frontend types if needed
    const formatted = result.rows.map(row => ({
        ...row,
        currentStock: row.current_stock,
        minStock: row.min_stock,
        imageUrl: row.image_url,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    }));
    console.log(`[${new Date().toISOString()}] GET /api/products - Success: ${formatted.length} products returned`);
    res.json(formatted);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] GET /api/products - Error:`, err.message || err);
    console.error('Database connection details:', {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER
    });
    res.status(500).json({ error: 'Server error: ' + (err.message || 'Unknown error') });
  }
});

// 2. ADD PRODUCT
app.post('/api/products', async (req, res) => {
  console.log(`[${new Date().toISOString()}] POST /api/products - IP: ${req.ip}`, req.body);
  const { name, category, price, currentStock, minStock, description, imageUrl, createdBy } = req.body;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Insert Product
    const productQuery = `
      INSERT INTO products (name, category, price, current_stock, min_stock, description, image_url, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const productRes = await client.query(productQuery, [
      name, category, price, currentStock, minStock, description, imageUrl, createdBy
    ]);
    const newProduct = productRes.rows[0];

    // Create Initial Transaction if stock > 0
    if (currentStock > 0) {
      // Get the name of the user creating the product to use in the transaction
      const userQuery = 'SELECT name FROM users WHERE id = $1';
      const userResult = await pool.query(userQuery, [createdBy]);
      const userName = userResult.rows[0]?.name || 'Unknown User';

      const txQuery = `
        INSERT INTO transactions (product_id, type, quantity, notes, created_by, user_name)
        VALUES ($1, 'in', $2, 'Initial Stock', $3, $4)
      `;
      await client.query(txQuery, [newProduct.id, currentStock, createdBy, userName]);
    }

    await client.query('COMMIT');
    console.log(`[${new Date().toISOString()}] POST /api/products - Success: Product ${newProduct.id} created`);
    res.status(201).json(newProduct);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`[${new Date().toISOString()}] POST /api/products - Error:`, err);
    res.status(500).json({ error: 'Transaction failed' });
  } finally {
    client.release();
  }
});

// 3. UPDATE PRODUCT
app.put('/api/products/:id', async (req, res) => {
  console.log(`[${new Date().toISOString()}] PUT /api/products/${req.params.id} - IP: ${req.ip}`, req.body);
  const { id } = req.params;
  const { name, category, minStock, description, imageUrl } = req.body;

  try {
    const query = `
      UPDATE products
      SET name = $1, category = $2, min_stock = $3, description = $4, image_url = $5, updated_at = NOW()
      WHERE id = $6 RETURNING *
    `;
    const result = await pool.query(query, [name, category, minStock, description, imageUrl, id]);

    if (result.rows.length > 0) {
      console.log(`[${new Date().toISOString()}] PUT /api/products/${id} - Success: Product updated`);
      res.json(result.rows[0]);
    } else {
      console.log(`[${new Date().toISOString()}] PUT /api/products/${id} - Error: Product not found`);
      res.status(404).json({ error: 'Product not found' });
    }
  } catch (err) {
    console.error(`[${new Date().toISOString()}] PUT /api/products/${id} - Error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// 4. DELETE PRODUCT
app.delete('/api/products/:id', async (req, res) => {
  console.log(`[${new Date().toISOString()}] DELETE /api/products/${req.params.id} - IP: ${req.ip}`);
  try {
    const result = await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);

    if (result.rowCount > 0) {
      console.log(`[${new Date().toISOString()}] DELETE /api/products/${req.params.id} - Success: Product deleted`);
      res.json({ message: 'Deleted successfully' });
    } else {
      console.log(`[${new Date().toISOString()}] DELETE /api/products/${req.params.id} - Error: Product not found`);
      res.status(404).json({ error: 'Product not found' });
    }
  } catch (err) {
    console.error(`[${new Date().toISOString()}] DELETE /api/products/${req.params.id} - Error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// 5. STOCK TRANSACTION (IN/OUT)
app.post('/api/transactions', async (req, res) => {
  console.log(`[${new Date().toISOString()}] POST /api/transactions - IP: ${req.ip}`, req.body);
  const { productId, type, quantity, notes, userName } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Check Stock for OUT
    const productRes = await client.query('SELECT current_stock, name FROM products WHERE id = $1', [productId]);
    const product = productRes.rows[0];

    if (!product) {
      throw new Error('Product not found');
    }

    if (type === 'out' && product.current_stock < quantity) {
      throw new Error('Insufficient stock');
    }

    // Update Product Stock
    const newStock = type === 'in'
      ? product.current_stock + quantity
      : product.current_stock - quantity;

    await client.query('UPDATE products SET current_stock = $1, updated_at = NOW() WHERE id = $2', [newStock, productId]);

    // Insert Transaction Record
    const txQuery = `
      INSERT INTO transactions (product_id, type, quantity, notes, user_name)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const txRes = await client.query(txQuery, [productId, type, quantity, notes, userName]);

    await client.query('COMMIT');
    console.log(`[${new Date().toISOString()}] POST /api/transactions - Success: Transaction ${txRes.rows[0].id} for product ${productId}`);
    res.json(txRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`[${new Date().toISOString()}] POST /api/transactions - Error:`, err);
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// 6. GET HISTORY (ALL or BY PRODUCT)
app.get('/api/transactions', async (req, res) => {
  console.log(`[${new Date().toISOString()}] GET /api/transactions - IP: ${req.ip}`);
  try {
    // Get all transactions with product info, ordered by date ascending for balance calculation
    const result = await pool.query(`
      SELECT t.*, p.name as product_name, p.current_stock as product_current_stock, p.image_url
      FROM transactions t
      JOIN products p ON t.product_id = p.id
      ORDER BY t.date ASC
    `);

    // Calculate stock balance before each transaction
    const productBalances = {};
    const transactionsWithBalance = result.rows.map(row => {
      const productId = row.product_id;

      // Initialize balance if first transaction for this product
      if (!productBalances[productId]) {
        productBalances[productId] = 0;
      }

      // Calculate balance before this transaction
      const balanceBefore = productBalances[productId];

      // Update balance for next transaction
      if (row.type === 'in') {
        productBalances[productId] += row.quantity;
      } else if (row.type === 'out') {
        productBalances[productId] -= row.quantity;
      }

      return {
        ...row,
        productId: row.product_id,
        productName: row.product_name,
        userName: row.user_name,
        balanceBefore: balanceBefore,
        balanceAfter: productBalances[productId],
        currentStock: row.product_current_stock
      };
    });

    // Return transactions in descending order (most recent first) but with calculated balances
    const formatted = transactionsWithBalance.reverse().map(tx => ({
      ...tx,
      balanceBefore: tx.balanceBefore,
      balanceAfter: tx.balanceAfter,
      currentStock: tx.currentStock
    }));

    console.log(`[${new Date().toISOString()}] GET /api/transactions - Success: ${formatted.length} transactions returned`);
    res.json(formatted);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] GET /api/transactions - Error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// 7. DASHBOARD STATS
app.get('/api/stats', async (req, res) => {
  console.log(`[${new Date().toISOString()}] GET /api/stats - IP: ${req.ip}`);
  try {
    const productsRes = await pool.query('SELECT * FROM products');
    const products = productsRes.rows;

    const totalValue = products.reduce((sum, p) => sum + (Number(p.price) * p.current_stock), 0);
    const lowStock = products.filter(p => p.current_stock <= p.min_stock).length;

    const recentTxRes = await pool.query(`
      SELECT t.*, p.name as product_name
      FROM transactions t
      JOIN products p ON t.product_id = p.id
      ORDER BY t.date DESC LIMIT 5
    `);

    // Map snake_case to camelCase
    const recentTransactions = recentTxRes.rows.map(row => ({
        ...row,
        productName: row.product_name,
        userName: row.user_name
    }));

    console.log(`[${new Date().toISOString()}] GET /api/stats - Success: Stats returned - ${products.length} products, ${recentTransactions.length} recent transactions`);
    res.json({
      totalProducts: products.length,
      totalStockValue: totalValue,
      lowStockItems: lowStock,
      recentTransactions
    });
  } catch (err) {
    console.error(`[${new Date().toISOString()}] GET /api/stats - Error:`, err);
    res.status(500).json({ error: err.message });
  }
});

// AUTHENTICATION ENDPOINTS
// Login endpoint
app.post('/api/login', async (req, res) => {
  console.log(`[${new Date().toISOString()}] POST /api/login - IP: ${req.ip}`, { username: req.body.username });
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user by username (name field) or email as fallback
    const userResult = await pool.query('SELECT * FROM users WHERE name = $1 OR email = $1', [username]);

    if (userResult.rows.length === 0) {
      console.log(`[${new Date().toISOString()}] Login failed: User not found for username: ${username}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];

    // Compare password with hashed password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      console.log(`[${new Date().toISOString()}] Login failed: Invalid password for username: ${username}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    console.log(`[${new Date().toISOString()}] Login successful for username: ${username}`);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Login error:`, err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user info (protected route)
app.get('/api/me', authenticateToken, async (req, res) => {
  console.log(`[${new Date().toISOString()}] GET /api/me - IP: ${req.ip}, User ID: ${req.user.id}`);
  try {
    const userResult = await pool.query('SELECT id, name, email, role, created_at FROM users WHERE id = $1', [req.user.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];
    console.log(`[${new Date().toISOString()}] Get current user successful for ID: ${user.id}`);
    res.json(user);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Get current user error:`, err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Middleware to authenticate token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    console.log(`[${new Date().toISOString()}] No token provided for protected route: ${req.method} ${req.path}`);
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      console.log(`[${new Date().toISOString()}] Invalid token for route: ${req.method} ${req.path}`, err);
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

// ADMIN ONLY: Get all users
app.get('/api/users', authenticateToken, async (req, res) => {
  console.log(`[${new Date().toISOString()}] GET /api/users - IP: ${req.ip}, User ID: ${req.user.id}, User Role: ${req.user.role}`);
  try {
    // Only allow admin users to get all users
    if (req.user.role !== 'admin') {
      console.log(`[${new Date().toISOString()}] Unauthorized access to users list by user ID: ${req.user.id}`);
      return res.status(403).json({ error: 'Admin access required' });
    }

    const result = await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC');
    console.log(`[${new Date().toISOString()}] GET /api/users - Success: ${result.rows.length} users returned`);
    res.json(result.rows);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] GET /api/users - Error:`, err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADMIN ONLY: Add a new user
app.post('/api/users', authenticateToken, async (req, res) => {
  console.log(`[${new Date().toISOString()}] POST /api/users - IP: ${req.ip}, User ID: ${req.user.id}, User Role: ${req.user.role}`, req.body);
  try {
    // Only allow admin users to add new users
    if (req.user.role !== 'admin') {
      console.log(`[${new Date().toISOString()}] Unauthorized attempt to add user by user ID: ${req.user.id}`);
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { name, email, password, role = 'user' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    // Check if user already exists
    const existingUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert new user
    const result = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role, created_at',
      [name, email, hashedPassword, role]
    );

    console.log(`[${new Date().toISOString()}] POST /api/users - Success: User ${result.rows[0].id} created by admin ${req.user.id}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] POST /api/users - Error:`, err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// ADMIN ONLY: Update user
app.put('/api/users/:id', authenticateToken, async (req, res) => {
  console.log(`[${new Date().toISOString()}] PUT /api/users/${req.params.id} - IP: ${req.ip}, User ID: ${req.user.id}, User Role: ${req.user.role}`, req.body);
  try {
    // Only allow admin users to update other users
    if (req.user.role !== 'admin') {
      console.log(`[${new Date().toISOString()}] Unauthorized attempt to update user by user ID: ${req.user.id}`);
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { id } = req.params;
    const { name, email, role } = req.body;

    // Update user
    const result = await pool.query(
      'UPDATE users SET name = $1, email = $2, role = $3 WHERE id = $4 RETURNING id, name, email, role, created_at',
      [name, email, role, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    console.log(`[${new Date().toISOString()}] PUT /api/users/${id} - Success: User updated by admin ${req.user.id}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] PUT /api/users/${id} - Error:`, err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// ADMIN ONLY: Delete user
app.delete('/api/users/:id', authenticateToken, async (req, res) => {
  console.log(`[${new Date().toISOString()}] DELETE /api/users/${req.params.id} - IP: ${req.ip}, User ID: ${req.user.id}, User Role: ${req.user.role}`);
  try {
    // Only allow admin users to delete other users
    if (req.user.role !== 'admin') {
      console.log(`[${new Date().toISOString()}] Unauthorized attempt to delete user by user ID: ${req.user.id}`);
      return res.status(403).json({ error: 'Admin access required' });
    }

    const result = await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);

    if (result.rowCount > 0) {
      console.log(`[${new Date().toISOString()}] DELETE /api/users/${req.params.id} - Success: User deleted by admin ${req.user.id}`);
      res.json({ message: 'User deleted successfully' });
    } else {
      console.log(`[${new Date().toISOString()}] DELETE /api/users/${req.params.id} - Error: User not found`);
      res.status(404).json({ error: 'User not found' });
    }
  } catch (err) {
    console.error(`[${new Date().toISOString()}] DELETE /api/users/${req.params.id} - Error:`, err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

app.listen(port, () => {
  console.log(`[${new Date().toISOString()}] Server running on port ${port}`);
  console.log(`[${new Date().toISOString()}] Access logs are being written to ./logs/access.log`);
});