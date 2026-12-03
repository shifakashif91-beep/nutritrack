import { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Users, Database, Plus, Pencil, Trash2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge, SourceBadge } from '../components/ui/Badge';
import { CustomIngredientModal } from '../components/CustomIngredientModal';

export function AdminDashboardPage() {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [foods, setFoods] = useState([]);
  const [tab, setTab] = useState('foods');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFood, setEditingFood] = useState(null);

  const loadAdminData = useCallback(async () => {
    try {
      const [usersRes, foodsRes] = await Promise.all([api.get('/admin/users'), api.get('/admin/foods')]);
      setUsers(usersRes.data.users || []);
      setFoods(foodsRes.data.foods || []);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleDeleteFood = async (id) => {
    try {
      await api.delete(`/admin/foods/${id}`);
      addToast('Food deleted from database.');
      loadAdminData();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 mb-1">
            <ShieldCheck className="h-4 w-4" />
            Role-Protected Admin Console
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Admin Dashboard</h1>
        </div>
        <Button
          onClick={() => {
            setEditingFood(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Public Food
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--nt-muted)]">Registered Users</p>
            <p className="mt-1 font-mono text-2xl font-extrabold">{users.length}</p>
          </div>
          <Users className="h-6 w-6 text-nt-accent" />
        </Card>
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[var(--nt-muted)]">Food Database Records</p>
            <p className="mt-1 font-mono text-2xl font-extrabold">{foods.length}</p>
          </div>
          <Database className="h-6 w-6 text-nt-accent" />
        </Card>
      </div>

      <div className="flex gap-2">
        <Button variant={tab === 'foods' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('foods')}>
          Manage Foods ({foods.length})
        </Button>
        <Button variant={tab === 'users' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('users')}>
          View Users ({users.length})
        </Button>
      </div>

      {tab === 'foods' ? (
        <Card>
          <CardHeader title="Database Food Records" />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--nt-border)] text-xs text-[var(--nt-muted)]">
                  <th className="pb-3 font-medium">Name</th>
                  <th className="pb-3 font-medium">Category</th>
                  <th className="pb-3 font-medium">Source</th>
                  <th className="pb-3 font-medium">Calories</th>
                  <th className="pb-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nt-border)]">
                {foods.map((f) => (
                  <tr key={f._id}>
                    <td className="py-2.5 font-medium">{f.name}</td>
                    <td className="py-2.5 text-xs text-[var(--nt-muted)]">{f.category}</td>
                    <td className="py-2.5">
                      <SourceBadge source={f.source} isDemoData={f.isDemoData} />
                    </td>
                    <td className="py-2.5 font-mono text-xs">{f.nutritionPerBase?.calories} kcal</td>
                    <td className="py-2.5 text-right space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingFood(f);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDeleteFood(f._id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Registered Users" subtitle="Password hashes are never exposed" />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--nt-border)] text-xs text-[var(--nt-muted)]">
                  <th className="pb-3 font-medium">Name</th>
                  <th className="pb-3 font-medium">Email</th>
                  <th className="pb-3 font-medium">Role</th>
                  <th className="pb-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nt-border)]">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-2.5 font-medium">{u.name}</td>
                    <td className="py-2.5 text-xs text-[var(--nt-muted)]">{u.email}</td>
                    <td className="py-2.5">
                      <Badge variant={u.role === 'admin' ? 'warn' : 'default'}>{u.role}</Badge>
                    </td>
                    <td className="py-2.5 font-mono text-xs text-[var(--nt-muted)]">
                      {u.createdAt?.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <CustomIngredientModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialFood={editingFood}
        onSaved={loadAdminData}
        isAdminMode
      />
    </div>
  );
}
