
import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, User as UserIcon, ShieldAlert, X, AlertTriangle } from 'lucide-react';
import { Card, Button, Input, Label, Badge } from '../components/ui';
import { getUsers, addUser, updateUser, deleteUser } from '../services/store';
import { User } from '../types';

export const Users: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'user' as 'admin' | 'user'
  });

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const usersData = await getUsers();
        // Filter out superadmin user to hide from the list
        const filteredUsers = usersData.filter(user => user.name.toLowerCase() !== 'superadmin');
        setUsers(filteredUsers);
      } catch (error) {
        console.error('Error fetching users:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [refresh]);

  const filteredUsers = users.filter(u =>
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const resetForm = () => {
    setFormData({ name: '', email: '', role: 'user' });
    setEditingId(null);
    setIsModalOpen(false);
  };

  const handleEdit = (user: User) => {
    setFormData({ name: user.name, email: user.email, role: user.role });
    setEditingId(user.id);
    setIsModalOpen(true);
  };

  const handleDelete = (id: number) => {
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    if (deleteId) {
      try {
        await deleteUser(deleteId);
        setRefresh(p => p + 1);
        setDeleteId(null);
      } catch (error) {
        console.error('Error deleting user:', error);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateUser({ id: editingId, ...formData });
      } else {
        await addUser(formData);
      }
      setRefresh(p => p + 1);
      resetForm();
    } catch (error) {
      console.error('Error saving user:', error);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        <p className="mt-4 text-slate-600">Loading users...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
           <p className="text-slate-500">Manage system access and roles.</p>
        </div>
        <Button icon={Plus} onClick={() => setIsModalOpen(true)} title="Add new user">Add User</Button>
      </div>

      <Card className="p-4">
        <div className="mb-6 relative max-w-md">
             <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
             <Input
                placeholder="Search users..."
                className="pl-10"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
             />
        </div>

        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="border-b border-slate-200">
                        <th className="py-4 px-4 font-semibold text-slate-500">User</th>
                        <th className="py-4 px-4 font-semibold text-slate-500">Role</th>
                        <th className="py-4 px-4 font-semibold text-slate-500 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {filteredUsers.map(user => (
                        <tr key={user.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                            <td className="py-4 px-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold shrink-0">
                                        {user.name.charAt(0)}
                                    </div>
                                    <div>
                                        <p className="font-medium text-slate-900">{user.name}</p>
                                        <p className="text-sm text-slate-500">{user.email}</p>
                                    </div>
                                </div>
                            </td>
                            <td className="py-4 px-4">
                                <Badge variant={user.role === 'admin' ? 'danger' : 'default'}>
                                    <span className="flex items-center gap-1">
                                        {user.role === 'admin' ? <ShieldAlert size={14} /> : <UserIcon size={14} />}
                                        {user.role.toUpperCase()}
                                    </span>
                                </Badge>
                            </td>
                            <td className="py-4 px-4 text-right">
                                <div className="flex justify-end gap-2">
                                    <button onClick={() => handleEdit(user)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit user">
                                        <Edit size={18} />
                                    </button>
                                    <button onClick={() => handleDelete(user.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete user">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                    {filteredUsers.length === 0 && (
                        <tr>
                            <td colSpan={3} className="py-8 text-center text-slate-400">No users found.</td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
      </Card>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <Card className="w-full max-w-md flex flex-col">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-slate-900">{editingId ? 'Edit User' : 'Add New User'}</h2>
                    <button onClick={resetForm} className="text-slate-400 hover:text-slate-600" title="Close modal">
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <Label>Full Name</Label>
                        <Input
                            required
                            placeholder="John Doe"
                            value={formData.name}
                            onChange={e => setFormData(prev => ({...prev, name: e.target.value}))}
                        />
                    </div>
                    <div>
                        <Label>Email Address</Label>
                        <Input
                            type="email"
                            required
                            placeholder="john@example.com"
                            value={formData.email}
                            onChange={e => setFormData(prev => ({...prev, email: e.target.value}))}
                        />
                    </div>
                    <div>
                        <Label>Role</Label>
                        <div className="relative">
                            <select
                                className="block w-full h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                                value={formData.role}
                                onChange={e => setFormData(prev => ({...prev, role: e.target.value as 'admin' | 'user'}))}
                            >
                                <option value="user">User</option>
                                <option value="admin">Administrator</option>
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-700">
                                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex justify-end gap-3">
                        <Button type="button" variant="ghost" onClick={resetForm} title="Cancel changes">Cancel</Button>
                        <Button type="submit" title={editingId ? 'Save updated user' : 'Create new user'}>
                            {editingId ? 'Update User' : 'Create User'}
                        </Button>
                    </div>
                </form>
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
              <h3 className="text-lg font-bold text-slate-900 mb-2">Delete User</h3>
              <p className="text-sm text-slate-500 mb-6">
                Are you sure you want to delete this user? This action cannot be undone.
              </p>
              <div className="flex gap-3 w-full">
                <Button
                  variant="ghost"
                  className="flex-1"
                  onClick={() => setDeleteId(null)}
                  title="Cancel deletion"
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  onClick={confirmDelete}
                  title="Confirm deletion"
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
