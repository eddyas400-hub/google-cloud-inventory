
import React, { useEffect, useState } from 'react';
import { Plus, Search, Filter, MoreVertical, Trash2, FileDown, Camera, X, Edit, AlertTriangle, ArrowRightLeft, ArrowUpRight, ArrowDownLeft, History, FileSpreadsheet, FileText } from 'lucide-react';
import { Card, Button, Input, Label, Badge } from '../components/ui';
import { getProducts, addProduct, deleteProduct, updateProduct, processStockTransaction, getTransactions, getUsers } from '../services/store';
import { Product, StockTransaction, User } from '../types';
import { useConfig } from '../components/ConfigProvider';
import * as XLSX from 'xlsx';

export const Inventory: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Form State for Add/Edit
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    minStock: '',
    initialStock: '',
    description: '',
    imageUrl: ''
  });
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Delete Confirmation State
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Transaction Modal State
  const [transactionModalOpen, setTransactionModalOpen] = useState(false);
  const [selectedProductForTx, setSelectedProductForTx] = useState<Product | null>(null);

  // History Modal State
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedProductForHistory, setSelectedProductForHistory] = useState<Product | null>(null);
  const [productHistory, setProductHistory] = useState<StockTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const { currentUser } = useConfig();
  const CURRENT_USER = currentUser?.name || 'Unknown User';

  const [txForm, setTxForm] = useState({
      type: 'in' as 'in' | 'out',
      quantity: '',
      notes: '',
      userName: CURRENT_USER
  });

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        setLoading(true);
        const productsData = await getProducts();
        setProducts(productsData);

        // Only fetch users if current user is admin (to avoid permission error)
        if (currentUser?.role === 'admin') {
          const usersData = await getUsers();
          setUsers(usersData);
        } else {
          // If not admin, set an empty array for users
          setUsers([]);
        }
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to load products or users. Please check your server connection.');
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, [refresh, currentUser]);

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Pagination logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentProducts = filteredProducts.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage: number) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1); // Reset to first page when changing items per page
  };

  const getUsernameById = (userId: number | undefined): string => {
    // Handle case where userId is undefined or null
    if (!userId) {
      return 'System';
    }

    // If user list is available, try to find the user
    if (users.length > 0) {
      const user = users.find(u => u.id === userId);
      return user ? user.name : 'Unknown';
    }
    // If user list is empty (non-admin), try to find the user in the current user's info
    // Or just return the userId as a fallback
    return userId === currentUser?.id ? currentUser.name || 'Me' : `User ${userId}`;
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setImagePreview(result);
        setFormData(prev => ({ ...prev, imageUrl: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const resetForm = () => {
      setFormData({ name: '', category: '', minStock: '', initialStock: '', description: '', imageUrl: '' });
      setImagePreview(null);
      setEditingId(null);
      setIsModalOpen(false);
  };

  const resetTxForm = () => {
      setTxForm({ type: 'in', quantity: '', notes: '', userName: CURRENT_USER });
      setSelectedProductForTx(null);
      setTransactionModalOpen(false);
  }

  const handleEdit = (product: Product) => {
      setFormData({
          name: product.name,
          category: product.category,
          minStock: product.minStock.toString(),
          initialStock: product.currentStock.toString(),
          description: product.description,
          imageUrl: product.imageUrl || ''
      });
      setImagePreview(product.imageUrl || null);
      setEditingId(product.id);
      setIsModalOpen(true);
  };

  const handleTransactionClick = (product: Product) => {
      setSelectedProductForTx(product);
      setTransactionModalOpen(true);
  };

  const handleHistoryClick = async (product: Product) => {
      setSelectedProductForHistory(product);
      try {
        setHistoryLoading(true);
        const allTransactions = await getTransactions();
        const history = allTransactions.filter(t => t.productId === product.id);

        // Calculate running balance for each transaction in chronological order
        let runningBalance = 0;
        const historyWithBalances = history.map(t => {
          // Calculate balance before this transaction
          const balanceBefore = runningBalance;

          // Update running balance based on transaction type
          if (t.type === 'in') {
            runningBalance += t.quantity;
          } else if (t.type === 'out') {
            runningBalance -= t.quantity;
          }

          return {
            ...t,
            balanceBefore: balanceBefore,
            balanceAfter: runningBalance
          };
        });

        setProductHistory(historyWithBalances);
        setHistoryModalOpen(true);
      } catch (error) {
        console.error('Error fetching transaction history:', error);
        alert('Error fetching transaction history: ' + (error as Error).message);
      } finally {
        setHistoryLoading(false);
      }
  };

  const handleDownloadExcel = () => {
    if (!productHistory.length || !selectedProductForHistory) return;

    const data = productHistory.map(t => ({
      Date: new Date(t.date).toLocaleDateString(),
      Time: new Date(t.date).toLocaleTimeString(),
      User: t.userName || 'Unknown',
      Type: t.type.toUpperCase(),
      Quantity: t.type === 'in' ? t.quantity : -t.quantity,
      Notes: t.notes || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Stock History");
    XLSX.writeFile(workbook, `${selectedProductForHistory.name.replace(/[^a-z0-9]/gi, '_')}_History.xlsx`);
  };

  const handleDownloadPDF = () => {
      if (!selectedProductForHistory) return;
      
      const printWindow = window.open('', '', 'height=600,width=800');
      if (!printWindow) return;

      const html = `
        <html>
          <head>
            <title>Stock History - ${selectedProductForHistory.name}</title>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; padding: 20px; color: #333; }
              h1 { margin-bottom: 5px; font-size: 24px; }
              p { margin-top: 0; color: #666; font-size: 14px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
              th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
              th { background-color: #f8fafc; font-weight: 600; color: #475569; }
              tr:nth-child(even) { background-color: #f9fafb; }
              .in { color: #16a34a; font-weight: 600; }
              .out { color: #dc2626; font-weight: 600; }
              .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 10px; text-transform: uppercase; }
              .badge-in { background: #dcfce7; color: #166534; }
              .badge-out { background: #fee2e2; color: #991b1b; }
            </style>
          </head>
          <body>
            <h1>Stock History: ${selectedProductForHistory.name}</h1>
            <p>Generated on: ${new Date().toLocaleString()}</p>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>User</th>
                  <th>Type</th>
                  <th>Qty</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                ${productHistory.map(t => `
                  <tr>
                    <td>${new Date(t.date).toLocaleString()}</td>
                    <td>${t.userName || 'Unknown'}</td>
                    <td><span class="badge badge-${t.type}">${t.type.toUpperCase()}</span></td>
                    <td class="${t.type}">${t.type === 'in' ? '+' : '-'}${t.quantity}</td>
                    <td>${t.notes || '-'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </body>
        </html>
      `;

      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
  };

  // --- Export All Products Logic ---
  const handleExportAllExcel = () => {
    if (!filteredProducts.length) return;

    const data = filteredProducts.map(p => ({
      Name: p.name,
      Category: p.category,
      Description: p.description,
      'Created By': getUsernameById(p.createdBy),
      'Current Stock': p.currentStock,
      'Min Stock': p.minStock,
      Status: p.currentStock <= p.minStock ? 'Low Stock' : 'OK'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory");
    XLSX.writeFile(workbook, `Inventory_List_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleExportAllPDF = () => {
    if (!filteredProducts.length) return;

    const printWindow = window.open('', '', 'height=600,width=800');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Product Inventory List</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 20px; color: #333; }
            h1 { margin-bottom: 5px; font-size: 24px; }
            p { margin-top: 0; color: #666; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f8fafc; font-weight: 600; color: #475569; }
            tr:nth-child(even) { background-color: #f9fafb; }
            .low-stock { color: #dc2626; font-weight: bold; }
          </style>
        </head>
        <body>
          <h1>Product Inventory List</h1>
          <p>Generated on: ${new Date().toLocaleString()}</p>
          <p>Total Products: ${filteredProducts.length}</p>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Description</th>
                <th>Current Stock</th>
                <th>Min Stock</th>
              </tr>
            </thead>
            <tbody>
              ${filteredProducts.map(p => `
                <tr>
                  <td>${p.name}</td>
                  <td>${p.category}</td>
                  <td>${p.description}</td>
                  <td class="${p.currentStock <= p.minStock ? 'low-stock' : ''}">${p.currentStock}</td>
                  <td>${p.minStock}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };
  // ---------------------------------

  const handleTxSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedProductForTx) return;

      try {
          await processStockTransaction(
              selectedProductForTx.id,
              txForm.type,
              Number(txForm.quantity),
              txForm.notes,
              txForm.userName
          );
          setRefresh(prev => prev + 1);
          resetTxForm();
      } catch (error: any) {
          console.error('Error processing transaction:', error);
          alert(error.message || "Transaction failed");
      }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingId) {
        await updateProduct({
          id: editingId,
          name: formData.name,
          category: formData.category,
          minStock: Number(formData.minStock) || 0,
          description: formData.description,
          imageUrl: formData.imageUrl || imagePreview || undefined
        });
      } else {
        await addProduct({
          name: formData.name,
          category: formData.category,
          price: 0,
          currentStock: Number(formData.initialStock) || 0,
          minStock: Number(formData.minStock) || 0,
          description: formData.description,
          imageUrl: formData.imageUrl || `https://picsum.photos/200/200?random=${Date.now()}`,
          createdBy: currentUser?.id || 1
        });
      }

      resetForm();
      setRefresh(prev => prev + 1);
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Error saving product: ' + (error as Error).message);
    }
  };

  const handleDelete = (id: number) => {
      setDeleteId(id);
  }

  const confirmDelete = async () => {
      if (deleteId) {
        try {
          await deleteProduct(deleteId);
          setRefresh(prev => prev + 1);
          setDeleteId(null);
        } catch (error) {
          console.error('Error deleting product:', error);
          alert('Error deleting product: ' + (error as Error).message);
          setDeleteId(null);
        }
      }
  }

  if (loading) return <div className="p-8 text-center">Loading inventory...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory</h1>
          <p className="text-slate-500">Manage your products and view stock levels.</p>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportAllExcel} title="Export List to Excel">
                <FileSpreadsheet size={18} className="mr-2 text-green-600" /> Excel
            </Button>
            <Button variant="outline" onClick={handleExportAllPDF} title="Print List to PDF">
                <FileText size={18} className="mr-2 text-red-600" /> PDF
            </Button>
            <Button icon={Plus} onClick={() => {
                resetForm(); // Ensure clean state
                setIsModalOpen(true);
            }} title="Add a new product to inventory">
                Add Product
            </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <Input
              placeholder="Search products..."
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button variant="outline" icon={Filter}>Filter</Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 w-16">Image</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500">Product Name</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500">Category</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500">Description</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500">Stock</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentProducts.length > 0 ? (
                currentProducts.map((product) => (
                  <tr key={product.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 group transition-colors">
                    <td className="py-4 px-4">
                      <div className="h-12 w-12 rounded-lg bg-slate-100 overflow-hidden">
                          <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" />
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-medium text-slate-900">{product.name}</p>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-sm text-slate-600 bg-slate-100 px-2 py-1 rounded-md">{product.category}</span>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-sm text-slate-600 truncate max-w-[250px]">{product.description}</p>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex flex-col">
                          <span className={`font-medium ${product.currentStock <= product.minStock ? 'text-red-600' : 'text-slate-700'}`}>
                              {product.currentStock}
                          </span>
                          {product.currentStock <= product.minStock && (
                              <span className="text-[10px] text-red-500 font-medium">Low Stock</span>
                          )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                          <button
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              onClick={() => handleTransactionClick(product)}
                              title="Stock Transaction"
                          >
                              <ArrowRightLeft size={20} />
                          </button>
                          <button
                              className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                              onClick={() => handleHistoryClick(product)}
                              title="View History"
                          >
                              <History size={20} />
                          </button>
                           <button
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              onClick={() => handleEdit(product)}
                              title="Edit Product"
                          >
                              <Edit size={20} />
                          </button>
                          <button
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              onClick={() => handleDelete(product.id)}
                              title="Delete Product"
                          >
                              <Trash2 size={20} />
                          </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">No products found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {filteredProducts.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 px-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-600">Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => handleItemsPerPageChange(Number(e.target.value))}
                className="border border-slate-300 rounded px-2 py-1 text-sm"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
              </select>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-sm text-slate-600">
                {indexOfFirstItem + 1}-{Math.min(indexOfLastItem, filteredProducts.length)} of {filteredProducts.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className={`p-2 rounded ${currentPage === 1 ? 'text-slate-400 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  &lt;
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      currentPage === page
                        ? 'bg-blue-500 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className={`p-2 rounded ${currentPage === totalPages ? 'text-slate-400 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  &gt;
                </button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Add/Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <Card className="w-full max-w-lg flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white z-10 rounded-t-xl">
                <h2 className="text-xl font-bold text-slate-900">
                    {editingId ? 'Edit Product' : 'Add New Product'}
                </h2>
                <button 
                    onClick={resetForm}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                    <X size={24} />
                </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 min-h-0">
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <Label>Product Name</Label>
                        <Input 
                            required 
                            placeholder="e.g. Wireless Mouse"
                            value={formData.name} 
                            onChange={e => setFormData(prev => ({...prev, name: e.target.value}))} 
                        />
                    </div>

                    {/* Image Upload Section */}
                    <div>
                        <Label>Product Image</Label>
                        <div className="flex flex-col sm:flex-row items-start gap-4">
                            <div className="relative h-32 w-32 flex-shrink-0 rounded-lg bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
                                {imagePreview ? (
                                    <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                                ) : (
                                    <Camera className="text-slate-400" size={32} />
                                )}
                            </div>
                            <div className="flex-1 w-full">
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        onChange={handleImageChange}
                                        className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            // Create a temporary input element to trigger camera
                                            const input = document.createElement('input');
                                            input.type = 'file';
                                            input.accept = 'image/*';
                                            input.capture = 'environment'; // This forces camera usage

                                            input.onchange = (e) => {
                                                const target = e.target as HTMLInputElement;
                                                if (target.files && target.files[0]) {
                                                    handleImageChange(e as unknown as React.ChangeEvent<HTMLInputElement>);
                                                }
                                            };

                                            input.click();
                                        }}
                                        className="sm:ml-2 px-4 py-2 text-sm bg-indigo-50 text-indigo-700 rounded-full font-semibold hover:bg-indigo-100 transition-colors mt-2 sm:mt-0"
                                    >
                                        Use Camera
                                    </button>
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    Take a photo with camera or upload from gallery.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Description - explicitly under image as requested */}
                    <div>
                        <Label>Description</Label>
                        <textarea 
                          className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-y min-h-[80px] bg-white text-slate-900"
                          rows={3}
                          value={formData.description}
                          onChange={e => setFormData(prev => ({...prev, description: e.target.value}))}
                          placeholder="Enter detailed product description..."
                        />
                    </div>

                    <div>
                        <Label>Category</Label>
                        <Input 
                            required 
                            placeholder="e.g. Electronics"
                            value={formData.category} 
                            onChange={e => setFormData(prev => ({...prev, category: e.target.value}))} 
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <Label>{editingId ? 'Current Stock' : 'Initial Stock'}</Label>
                            <Input 
                                type="number" 
                                min="0"
                                placeholder="0"
                                value={formData.initialStock} 
                                onChange={e => setFormData(prev => ({...prev, initialStock: e.target.value}))} 
                                disabled={!!editingId} // Disable in edit mode to force transaction use
                                className={editingId ? "bg-slate-100 text-slate-500" : ""}
                            />
                            {editingId && <p className="text-xs text-slate-400 mt-1">Use transaction icon to adjust stock</p>}
                        </div>
                        <div>
                            <Label>Min Stock Alert</Label>
                            <Input 
                                type="number" 
                                required 
                                min="0"
                                placeholder="5"
                                value={formData.minStock} 
                                onChange={e => setFormData(prev => ({...prev, minStock: e.target.value}))} 
                            />
                        </div>
                    </div>

                    <div className="flex gap-3 justify-end pt-4 border-t border-slate-50 mt-2">
                        <Button type="button" variant="ghost" onClick={resetForm}>Cancel</Button>
                        <Button type="submit">
                            {editingId ? 'Update Product' : 'Save Product'}
                        </Button>
                    </div>
                </form>
            </div>
          </Card>
        </div>
      )}

      {/* Transaction Modal */}
      {transactionModalOpen && selectedProductForTx && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <Card className="w-full max-w-sm flex flex-col">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-white rounded-t-xl">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">Stock Transaction</h2>
                        <p className="text-sm text-slate-500 truncate max-w-[200px]">{selectedProductForTx.name}</p>
                    </div>
                    <button 
                        onClick={resetTxForm}
                        className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>
                
                <form onSubmit={handleTxSubmit} className="p-5 space-y-4">
                    <div className="flex bg-slate-100 p-1 rounded-lg">
                        <button 
                            type="button"
                            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${txForm.type === 'in' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            onClick={() => setTxForm(prev => ({...prev, type: 'in'}))}
                        >
                            <ArrowDownLeft size={16} /> Stock In
                        </button>
                        <button 
                            type="button"
                             className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${txForm.type === 'out' ? 'bg-white text-red-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            onClick={() => setTxForm(prev => ({...prev, type: 'out'}))}
                        >
                            <ArrowUpRight size={16} /> Stock Out
                        </button>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 flex justify-between items-center">
                        <span className="text-sm text-slate-500">Current Stock:</span>
                        <span className="font-bold text-slate-900 text-lg">{selectedProductForTx.currentStock}</span>
                    </div>

                    <div>
                        <Label>Quantity</Label>
                        <Input 
                            type="number" 
                            min="1" 
                            required 
                            placeholder="0"
                            value={txForm.quantity} 
                            onChange={e => setTxForm(prev => ({...prev, quantity: e.target.value}))} 
                        />
                    </div>

                    <div>
                        <Label>Performed By</Label>
                        <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-700 font-medium">
                            {txForm.userName}
                        </div>
                    </div>

                    <div>
                        <Label>Notes</Label>
                        <textarea 
                          className="w-full rounded-lg border border-slate-300 p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none bg-white text-slate-900"
                          rows={2}
                          value={txForm.notes}
                          onChange={e => setTxForm(prev => ({...prev, notes: e.target.value}))}
                          placeholder="Reason for stock adjustment..."
                        />
                    </div>

                    <div className="pt-2">
                         <Button type="submit" className="w-full" variant={txForm.type === 'in' ? 'primary' : 'danger'}>
                            Confirm {txForm.type === 'in' ? 'Stock In' : 'Stock Out'}
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
      )}

      {/* History Modal */}
      {historyModalOpen && selectedProductForHistory && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <Card className="w-full max-w-2xl flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-white rounded-t-xl sticky top-0 z-10">
                <div>
                    <h2 className="text-lg font-bold text-slate-900">Stock History</h2>
                    <p className="text-sm text-slate-500">{selectedProductForHistory.name}</p>
                    <p className="text-sm text-slate-600 mt-1">Current Stock: <span className="font-semibold">{selectedProductForHistory.currentStock}</span></p>
                </div>
                <div className="flex items-center gap-2">
                     <Button size="sm" variant="outline" onClick={handleDownloadExcel} title="Download XLSX">
                        <FileSpreadsheet size={16} className="mr-1 text-green-600" /> Excel
                     </Button>
                     <Button size="sm" variant="outline" onClick={handleDownloadPDF} title="Print PDF">
                        <FileText size={16} className="mr-1 text-red-600" /> PDF
                     </Button>
                    <button
                        onClick={() => setHistoryModalOpen(false)}
                        className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors ml-2"
                        title="Close modal"
                    >
                        <X size={20} />
                    </button>
                </div>
            </div>
            
            <div className="p-0 overflow-y-auto flex-1 min-h-0">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                        <tr>
                            <th className="py-3 px-4 font-semibold text-slate-600">Date</th>
                            <th className="py-3 px-4 font-semibold text-slate-600">User</th>
                            <th className="py-3 px-4 font-semibold text-slate-600">Type</th>
                            <th className="py-3 px-4 font-semibold text-slate-600">Qty</th>
                            <th className="py-3 px-4 font-semibold text-slate-600">Before</th>
                            <th className="py-3 px-4 font-semibold text-slate-600">After</th>
                            <th className="py-3 px-4 font-semibold text-slate-600">Notes</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {productHistory.map((t) => (
                            <tr key={t.id} className="hover:bg-slate-50">
                                <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                                    {new Date(t.date).toLocaleDateString()} <br/>
                                    <span className="text-xs">{new Date(t.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                </td>
                                <td className="py-3 px-4 text-slate-700 font-medium">
                                    {t.userName || 'Unknown'}
                                </td>
                                <td className="py-3 px-4">
                                    <Badge variant={t.type === 'in' ? 'success' : 'danger'}>
                                        {t.type.toUpperCase()}
                                    </Badge>
                                </td>
                                <td className="py-3 px-4 font-mono font-medium text-slate-700">
                                    {t.type === 'in' ? '+' : '-'}{t.quantity || 0}
                                </td>
                                <td className="py-3 px-4 font-mono">
                                    {t.balanceBefore !== undefined ? t.balanceBefore : '-'}
                                </td>
                                <td className="py-3 px-4 font-mono">
                                    {t.balanceAfter !== undefined ? t.balanceAfter : '-'}
                                </td>
                                <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate">{t.notes || '-'}</td>
                            </tr>
                        ))}
                        {productHistory.length === 0 && (
                            <tr>
                                <td colSpan={5} className="py-8 text-center text-slate-400">No transactions found for this product.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <Card className="w-full max-w-sm p-6 transform transition-all scale-100">
            <div className="flex flex-col items-center text-center">
              <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center mb-4 text-red-600">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Product</h3>
              <p className="text-sm text-slate-500 mb-6">
                Are you sure you want to delete this product? This action cannot be undone.
              </p>
              <div className="flex gap-3 w-full">
                <Button 
                  variant="ghost" 
                  className="flex-1" 
                  onClick={() => setDeleteId(null)}
                >
                  Cancel
                </Button>
                <Button 
                  variant="danger" 
                  className="flex-1" 
                  onClick={confirmDelete}
                >
                  Delete
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
