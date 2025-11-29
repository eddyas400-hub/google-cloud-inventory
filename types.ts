
export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'user';
}

export interface Product {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  imageUrl?: string;
  currentStock: number;
  minStock: number;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockTransaction {
  id: number;
  productId: number;
  productName?: string; // specific for UI convenience
  type: 'in' | 'out';
  quantity: number;
  notes: string;
  date: string;
  createdBy: number;
  userName?: string;
  balanceBefore?: number;
  balanceAfter?: number;
  currentStock?: number;
  image_url?: string; // from the joined products table
}

export interface DashboardStats {
  totalProducts: number;
  totalStockValue: number;
  lowStockItems: number;
  recentTransactions: StockTransaction[];
}
