
import { Product, StockTransaction, DashboardStats, User } from '../types';
import {
  getProducts as apiGetProducts,
  addProduct as apiAddProduct,
  updateProduct as apiUpdateProduct,
  deleteProduct as apiDeleteProduct,
  getTransactions as apiGetTransactions,
  processStockTransaction as apiProcessStockTransaction,
  getDashboardStats as apiGetDashboardStats,
  getUsers as apiGetUsers,
  addUser as apiAddUser,
  updateUser as apiUpdateUser,
  deleteUser as apiDeleteUser,
  login as apiLogin,
  getCurrentUser as apiGetCurrentUser,
  logout as apiLogout
} from './api';

// Product API methods
export async function getProducts(): Promise<Product[]> {
  return apiGetProducts();
}

export async function addProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product> {
  return apiAddProduct(product);
}

export async function updateProduct(product: Partial<Product> & { id: number }): Promise<Product> {
  return apiUpdateProduct(product);
}

export async function processStockTransaction(
  productId: number,
  type: 'in' | 'out',
  quantity: number,
  notes: string,
  userName: string
): Promise<StockTransaction> {
  return apiProcessStockTransaction(productId, type, quantity, notes, userName);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  return apiGetDashboardStats();
}

export async function deleteProduct(id: number) {
  return apiDeleteProduct(id);
}

// User Management API methods
export async function getUsers(): Promise<User[]> {
  return apiGetUsers();
}

export async function addUser(user: Omit<User, 'id'>) {
  return apiAddUser(user);
}

export async function updateUser(user: User) {
  return apiUpdateUser(user);
}

export async function deleteUser(id: number) {
  return apiDeleteUser(id);
}

// Authentication methods
export async function login(username: string, password: string) {
  return apiLogin(username, password);
}

export async function getCurrentUser() {
  return apiGetCurrentUser();
}

export async function logout() {
  return apiLogout();
}

// Transaction API method
export async function getTransactions(): Promise<StockTransaction[]> {
  return apiGetTransactions();
}
