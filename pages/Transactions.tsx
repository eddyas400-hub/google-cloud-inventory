import React, { useEffect, useState } from 'react';
import { Card, Button, Input, Label, Badge } from '../components/ui';
import { getProducts, processStockTransaction, getTransactions } from '../services/store';
import { Product, StockTransaction } from '../types';
import { ArrowDownLeft, ArrowUpRight, History } from 'lucide-react';

export const Transactions: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [mode, setMode] = useState<'in' | 'out'>('in');

  // Form State
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [productsData, transactionsData] = await Promise.all([
          getProducts(),
          getTransactions()
        ]);
        setProducts(productsData);
        setTransactions(transactionsData);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !quantity) return;

    setLoading(true);
    setTimeout(() => {
        try {
            processStockTransaction(
                Number(selectedProduct),
                mode,
                Number(quantity),
                notes,
                'Admin' // Hardcoded user for this view as it doesn't have a user input
            );
            // Reset form
            setSelectedProduct('');
            setQuantity('');
            setNotes('');
            refreshData();
            alert('Transaction successful!');
        } catch (err: any) {
            alert(err.message || 'Transaction failed');
        } finally {
            setLoading(false);
        }
    }, 500); // Simulate network delay
  };

  const currentProduct = products.find(p => p.id === Number(selectedProduct));

  return (
    <div className="space-y-6">
       <div>
          <h1 className="text-2xl font-bold text-slate-900">Stock Management</h1>
          <p className="text-slate-500">Record incoming and outgoing stock.</p>
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Transaction Form */}
        <div className="lg:col-span-1">
          <Card className="p-6 sticky top-8">
            <h2 className="text-lg font-bold mb-6">New Transaction</h2>
            
            <div className="flex bg-slate-100 p-1 rounded-lg mb-6">
                <button
                    className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${mode === 'in' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    onClick={() => setMode('in')}
                    title="Add stock to inventory"
                >
                    <ArrowDownLeft size={16} /> Stock In
                </button>
                <button
                     className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${mode === 'out' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    onClick={() => setMode('out')}
                    title="Remove stock from inventory"
                >
                    <ArrowUpRight size={16} /> Stock Out
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Select Product</Label>
                <select
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  required
                >
                  <option value="">Choose a product...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Current: {p.currentStock})
                    </option>
                  ))}
                </select>
              </div>

              {currentProduct && (
                  <div className="p-3 bg-slate-50 rounded-lg text-sm border border-slate-100">
                      <p className="text-slate-500">Current Stock: <span className="font-semibold text-slate-900">{currentProduct.currentStock}</span></p>
                      <p className="text-slate-500">Price: <span className="font-semibold text-slate-900">Rp {currentProduct.price.toLocaleString('id-ID')}</span></p>
                  </div>
              )}

              <div>
                <Label>Quantity</Label>
                <Input 
                    type="number" 
                    min="1" 
                    required 
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div>
                <Label>Notes (Optional)</Label>
                <textarea 
                  className="w-full rounded-lg border border-slate-300 p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Supplier delivery, Customer sale..."
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                variant={mode === 'in' ? 'primary' : 'danger'}
                loading={loading}
                title={mode === 'in' ? 'Add stock to inventory' : 'Remove stock from inventory'}
              >
                {mode === 'in' ? 'Add Stock' : 'Remove Stock'}
              </Button>
            </form>
          </Card>
        </div>

        {/* History Table */}
        <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
                <History size={20} className="text-slate-400" />
                Recent Transactions
            </h2>
            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="py-3 px-4 font-semibold text-slate-600">Date</th>
                                <th className="py-3 px-4 font-semibold text-slate-600">Type</th>
                                <th className="py-3 px-4 font-semibold text-slate-600">Product (Current Stock)</th>
                                <th className="py-3 px-4 font-semibold text-slate-600">Qty</th>
                                <th className="py-3 px-4 font-semibold text-slate-600">Before</th>
                                <th className="py-3 px-4 font-semibold text-slate-600">After</th>
                                <th className="py-3 px-4 font-semibold text-slate-600">Notes</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {transactions.map((t) => {
                                // Find the associated product to get its image
                                const associatedProduct = products.find(p => p.id === t.productId);
                                return (
                                <tr key={t.id} className="hover:bg-slate-50">
                                    <td className="py-3 px-4 text-slate-500">
                                        {new Date(t.date).toLocaleDateString()} <br/>
                                        <span className="text-xs">{new Date(t.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                    </td>
                                    <td className="py-3 px-4">
                                        <Badge variant={t.type === 'in' ? 'success' : 'danger'}>
                                            {t.type.toUpperCase()}
                                        </Badge>
                                    </td>
                                    <td className="py-3 px-4 font-medium text-slate-900">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-lg bg-slate-100 overflow-hidden flex-shrink-0">
                                                <img src={t.image_url || associatedProduct?.imageUrl || `https://picsum.photos/40/40?random=${t.productId}`} alt={t.productName} className="h-full w-full object-cover" />
                                            </div>
                                            <div>
                                                {t.productName}
                                                <div className="text-xs text-slate-500">Current: {t.currentStock !== undefined ? t.currentStock : '-'}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 font-mono">{t.quantity}</td>
                                    <td className="py-3 px-4 font-mono">{t.balanceBefore !== undefined ? t.balanceBefore : '-'}</td>
                                    <td className="py-3 px-4 font-mono">{t.balanceAfter !== undefined ? t.balanceAfter : '-'}</td>
                                    <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate">{t.notes || '-'}</td>
                                </tr>
                                )})}
                            {transactions.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="py-8 text-center text-slate-400">No transactions recorded yet.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
      </div>
    </div>
  );
};