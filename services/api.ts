import { Product, StockTransaction, DashboardStats, User } from '../types';
import { logger } from './logger';

// API base URL - defaults to localhost:3031 in development
const API_BASE_URL = '';


// Type guard to check if response is an error
interface ApiError {
  error: string;
}

function isApiError(obj: any): obj is ApiError {
  return obj && typeof obj.error === 'string';
}

// Helper function to handle API responses
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();

  if (isApiError(data)) {
    throw new Error(data.error);
  }

  return data;
}

// Product API methods
export async function getProducts(): Promise<Product[]> {
  logger.info('API call: getProducts');

  try {
    logger.info(`Making request to ${API_BASE_URL}/api/products`);
    const response = await fetch(`${API_BASE_URL}/api/products`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const result = await handleResponse<Product[]>(response);
    logger.info(`Received ${result.length} products from server`);
    return result;
  } catch (error) {
    logger.error('Error fetching products:', error);
    throw error;
  }
}

export async function addProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
  logger.info('API call: addProduct', product);

  try {
    logger.info(`Making POST request to ${API_BASE_URL}/api/products`);
    const response = await fetch(`${API_BASE_URL}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(product),
    });
    const result = await handleResponse<Product>(response);
    logger.info(`Product added successfully with ID: ${result.id}`);
    return result;
  } catch (error) {
    logger.error('Error adding product:', error);
    throw error;
  }
}

export async function updateProduct(product: Partial<Product> & { id: number }): Promise<Product> {
  logger.info('API call: updateProduct', product);

  try {
    logger.info(`Making PUT request to ${API_BASE_URL}/api/products/${product.id}`);
    const response = await fetch(`${API_BASE_URL}/api/products/${product.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: product.name,
        category: product.category,
        description: product.description,
        minStock: product.minStock,
        imageUrl: product.imageUrl,
      }),
    });
    const result = await handleResponse<Product>(response);
    logger.info(`Product updated successfully with ID: ${result.id}`);
    return result;
  } catch (error) {
    logger.error('Error updating product:', error);
    throw error;
  }
}

export async function deleteProduct(id: number): Promise<void> {
  logger.info('API call: deleteProduct', { id });

  try {
    logger.info(`Making DELETE request to ${API_BASE_URL}/api/products/${id}`);
    const response = await fetch(`${API_BASE_URL}/api/products/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    await handleResponse(response);
    logger.info(`Product deleted successfully with ID: ${id}`);
  } catch (error) {
    logger.error('Error deleting product:', error);
    throw error;
  }
}

// Transaction API methods
export async function getTransactions(): Promise<StockTransaction[]> {
  logger.info('API call: getTransactions');

  try {
    logger.info(`Making request to ${API_BASE_URL}/api/transactions`);
    const response = await fetch(`${API_BASE_URL}/api/transactions`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const result = await handleResponse<StockTransaction[]>(response);
    logger.info(`Received ${result.length} transactions from server`);
    return result;
  } catch (error) {
    logger.error('Error fetching transactions:', error);
    throw error;
  }
}

export async function processStockTransaction(
  productId: number,
  type: 'in' | 'out',
  quantity: number,
  notes: string,
  userName: string
): Promise<StockTransaction> {
  logger.info('API call: processStockTransaction', { productId, type, quantity, notes, userName });

  try {
    logger.info(`Making POST request to ${API_BASE_URL}/api/transactions`);
    const response = await fetch(`${API_BASE_URL}/api/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        productId,
        type,
        quantity,
        notes,
        userName,
      }),
    });
    const result = await handleResponse<StockTransaction>(response);
    logger.info(`Stock transaction processed successfully with ID: ${result.id}`);
    return result;
  } catch (error) {
    logger.error('Error processing stock transaction:', error);
    throw error;
  }
}

// Dashboard API methods
export async function getDashboardStats(): Promise<DashboardStats> {
  logger.info('API call: getDashboardStats');

  try {
    logger.info(`Making request to ${API_BASE_URL}/api/stats`);
    const response = await fetch(`${API_BASE_URL}/api/stats`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const result = await handleResponse<DashboardStats>(response);
    logger.info(`Dashboard stats received: ${result.totalProducts} products, ${result.lowStockItems} low stock items`);
    return result;
  } catch (error) {
    logger.error('Error fetching dashboard stats:', error);
    throw error;
  }
}

// User API methods
export async function getUsers(): Promise<User[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/users`, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}` // Include auth token
      },
    });

    if (response.ok) {
      const users = await handleResponse<User[]>(response);
      return users;
    } else if (response.status === 401 || response.status === 403) {
      throw new Error('Authentication required. Please log in.');
    } else {
      throw new Error(`Failed to fetch users: ${response.status}`);
    }
  } catch (error) {
    console.error('Error fetching users:', error);
    throw error;
  }
}

export async function addUser(user: Omit<User, 'id'>): Promise<User> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}` // Include auth token
      },
      body: JSON.stringify(user),
    });

    if (response.ok) {
      const result = await handleResponse<User>(response);
      return result;
    } else if (response.status === 401 || response.status === 403) {
      throw new Error('Permission denied. Admin access required.');
    } else {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to add user');
    }
  } catch (error) {
    console.error('Error adding user:', error);
    throw error;
  }
}

export async function updateUser(user: User): Promise<User> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/users/${user.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}` // Include auth token
      },
      body: JSON.stringify(user),
    });

    if (response.ok) {
      const result = await handleResponse<User>(response);
      return result;
    } else if (response.status === 401 || response.status === 403) {
      throw new Error('Permission denied. Admin access required.');
    } else {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to update user');
    }
  } catch (error) {
    console.error('Error updating user:', error);
    throw error;
  }
}

export async function deleteUser(id: number): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/users/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}` // Include auth token
      },
    });

    if (response.ok) {
      await handleResponse(response);
    } else if (response.status === 401 || response.status === 403) {
      throw new Error('Permission denied. Admin access required.');
    } else {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to delete user');
    }
  } catch (error) {
    console.error('Error deleting user:', error);
    throw error;
  }
}

// Authentication API functions
export async function login(username: string, password: string): Promise<{ token: string; user: User }> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    });

    if (response.ok) {
      const result = await handleResponse<{ token: string; user: User }>(response);
      // Store the token in localStorage
      localStorage.setItem('token', result.token);
      return result;
    } else {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Login failed');
    }
  } catch (error) {
    console.error('Login error:', error);
    throw error;
  }
}

export async function getCurrentUser(): Promise<User> {
  const token = localStorage.getItem('token');
  if (!token) {
    throw new Error('No authentication token found');
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/me`, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` // Include auth token
      },
    });

    if (response.ok) {
      const user = await handleResponse<User>(response);
      return user;
    } else if (response.status === 401) {
      // Token might be expired, clear it
      localStorage.removeItem('token');
      throw new Error('Authentication token expired');
    } else {
      throw new Error('Failed to get current user');
    }
  } catch (error) {
    console.error('Get current user error:', error);
    throw error;
  }
}

export async function logout(): Promise<void> {
  // Clear the authentication token
  localStorage.removeItem('token');
}

// Server configuration check
export interface ServerConfig {
  apiUrl: string;
  status: 'online' | 'offline' | 'unknown';
  timestamp: string;
}

export async function checkServerConfig(): Promise<ServerConfig> {
  try {
    // Try to make a simple request to check if the server is accessible
    const response = await fetch(`${API_BASE_URL}/api/products`, {
      method: 'HEAD', // Use HEAD to just check if the endpoint is accessible
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return {
      apiUrl: API_BASE_URL,
      status: response.ok ? 'online' : 'offline',
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Error checking server config:', error);
    return {
      apiUrl: API_BASE_URL,
      status: 'offline',
      timestamp: new Date().toISOString(),
    };
  }
}