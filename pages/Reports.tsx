
import React, { useEffect, useState } from 'react';
import { Card, Button, Badge } from '../components/ui';
import { getProducts, getTransactions } from '../services/store';
import { Product, StockTransaction } from '../types';
import { Printer, FileBarChart, History } from 'lucide-react';

export const Reports: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);

  useEffect(() => {
    setProducts(getProducts());
    setTransactions(getTransactions());
  }, []);

  const totalInventoryValue = products.reduce((sum, p) => sum + (p.price * p.currentStock), 0);
  const totalStockCount = products.reduce((sum, p) => sum + p.currentStock, 0);

  return (
    <div className="space-y-8 print:space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-slate-500">Inventory valuation and movement history.</p>
        </div>
        <Button icon={Printer} onClick={() => window.print()} title="Print this report">
          Print Report
        </Button>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-8">
        <h1 className="text-3xl font-bold text-slate-900">StockMaster Inventory Report</h1>
        <p className="text-slate-500">Generated on {new Date().toLocaleString()}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2">
        <Card className="p-6 border-l-4 border-l-blue-500">
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-1">Total Inventory Value</h3>
            <p className="text-3xl font-bold text-slate-900">Rp {totalInventoryValue.toLocaleString('id-ID')}</p>
        </Card>
        <Card className="p-6 border-l-4 border-l-emerald-500">
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-1">Total Items in Stock</h3>
            <p className="text-3xl font-bold text-slate-900">{totalStockCount} units</p>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden print:shadow-none print:border">
        <div className="p-6 border-b border-slate-100 bg-slate-50 print:bg-white print:border-b-2 print:border-slate-900">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileBarChart className="text-slate-400" size={20} />
                Inventory Summary
            </h2>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 print:bg-slate-100">
                    <tr>
                        <th className="py-3 px-6 font-semibold text-slate-600">Product Name</th>
                        <th className="py-3 px-6 font-semibold text-slate-600">Category</th>
                        <th className="py-3 px-6 font-semibold text-slate-600 text-right">Price</th>
                        <th className="py-3 px-6 font-semibold text-slate-600 text-center">Stock</th>
                        <th className="py-3 px-6 font-semibold text-slate-600 text-right">Total Value</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {products.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50 print:hover:bg-white">
                            <td className="py-3 px-6 font-medium text-slate-900">{p.name}</td>
                            <td className="py-3 px-6 text-slate-500">{p.category}</td>
                            <td className="py-3 px-6 text-slate-900 text-right">Rp {p.price.toLocaleString('id-ID')}</td>
                            <td className="py-3 px-6 text-center">
                                <span className={`font-medium ${p.currentStock <= p.minStock ? 'text-red-600' : 'text-slate-700'}`}>
                                    {p.currentStock}
                                </span>
                            </td>
                            <td className="py-3 px-6 text-right font-medium text-slate-900">
                                Rp {(p.price * p.currentStock).toLocaleString('id-ID')}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
      </Card>

      <div className="page-break-before"></div>

      <Card className="p-0 overflow-hidden mt-8 print:shadow-none print:border print:mt-8">
        <div className="p-6 border-b border-slate-100 bg-slate-50 print:bg-white print:border-b-2 print:border-slate-900">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <History className="text-slate-400" size={20} />
                Recent Transactions Log
            </h2>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 print:bg-slate-100">
                    <tr>
                        <th className="py-3 px-6 font-semibold text-slate-600">Date</th>
                        <th className="py-3 px-6 font-semibold text-slate-600">Product (Current)</th>
                        <th className="py-3 px-6 font-semibold text-slate-600">Type</th>
                        <th className="py-3 px-6 font-semibold text-slate-600">Qty</th>
                        <th className="py-3 px-6 font-semibold text-slate-600">User</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {transactions.slice(0, 50).map(t => (
                        <tr key={t.id} className="hover:bg-slate-50 print:hover:bg-white">
                            <td className="py-3 px-6 text-slate-500">
                                {new Date(t.date).toLocaleDateString()} <span className="text-xs text-slate-400 ml-1">{new Date(t.date).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                            </td>
                            <td className="py-3 px-6 font-medium text-slate-900">
                                {t.productName}
                                {t.currentStock !== undefined && (
                                    <div className="text-xs text-slate-500">Current: {t.currentStock}</div>
                                )}
                            </td>
                            <td className="py-3 px-6">
                                <Badge variant={t.type === 'in' ? 'success' : 'danger'}>
                                    {t.type.toUpperCase()}
                                </Badge>
                            </td>
                            <td className="py-3 px-6 font-mono">
                                {t.type === 'in' ? '+' : '-'}{t.quantity}
                            </td>
                            <td className="py-3 px-6 text-slate-600">{t.userName || 'System'}</td>
                        </tr>
                    ))}
                    {transactions.length === 0 && (
                        <tr><td colSpan={5} className="py-8 text-center text-slate-400">No transactions recorded.</td></tr>
                    )}
                </tbody>
            </table>
        </div>
      </Card>
      
      <style>{`
        @media print {
          .page-break-before { page-break-before: always; }
        }
      `}</style>
    </div>
  );
};
