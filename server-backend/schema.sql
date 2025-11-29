CREATE DATABASE stock_master;

\c stock_master;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert the requested users with hashed passwords
INSERT INTO users (name, email, password_hash, role) VALUES
('admin', 'admin@stock.com', '$2a$10$2JLn6wrh/VI7ywCY4WPwB.CJP66mAsutbMhjn/foMbnbr7rc8SYGm', 'admin'),  -- adminmeruya (hashed)
('rudi', 'rudi@stock.com', '$2a$10$MujVutqYm/1oCxTm4qFNO.jr7vMSuvzgL6lAQzhuYofUaVy01jvP.', 'user'),    -- villa01 (hashed)
('adit', 'adit@stock.com', '$2a$10$OG/vWo5I2C.nAxrDCeTlkO.6h.hvfKDexGg14W8Idt6EZAy4C0aG.', 'user'),    -- villa02 (hashed)
('superadmin', 'superadmin@stock.com', '$2a$10$xxfnbYeq6r9GpMP5c5vrwez.T2OzLPAoR5enYJdv4HYXiSjWEYX66', 'admin'); -- superp4ssword (hashed)

CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    price DECIMAL(15, 2) DEFAULT 0,
    image_url TEXT,
    current_stock INTEGER DEFAULT 0,
    min_stock INTEGER DEFAULT 0,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transactions (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    type VARCHAR(10) CHECK (type IN ('in', 'out')),
    quantity INTEGER NOT NULL,
    notes TEXT,
    created_by INTEGER REFERENCES users(id),
    user_name VARCHAR(255), -- Snapshot of user name at time of tx
    date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed Data
INSERT INTO users (name, email, role) VALUES ('Admin User', 'admin@stock.com', 'admin');