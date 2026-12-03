import { useState, useEffect } from 'react';
import { Save, User } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';

export function ProfilePage() {
  const { user, updateUserState } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    name: '',
    email: '',
    heightCm: '',
    weightKg: '',
    age: '',
    preferredUnitSystem: 'metric',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        heightCm: user.profile?.heightCm ?? '',
        weightKg: user.profile?.weightKg ?? '',
        age: user.profile?.age ?? '',
        preferredUnitSystem: user.profile?.preferredUnitSystem || 'metric',
      });
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', form);
      updateUserState(data.user);
      addToast('Profile updated!');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Profile</h1>
        <p className="text-sm text-[var(--nt-muted)]">Manage your personal details and unit preferences.</p>
      </div>

      <Card>
        <CardHeader
          title="Account Information"
          subtitle="Only essential profile fields are stored"
          action={
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-nt-accent/15 text-nt-accent">
              <User className="h-5 w-5" />
            </div>
          }
        />
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Height (cm)"
              type="number"
              min="50"
              max="280"
              value={form.heightCm}
              onChange={(e) => setForm((p) => ({ ...p, heightCm: e.target.value }))}
            />
            <Input
              label="Weight (kg)"
              type="number"
              min="20"
              max="400"
              step="0.1"
              value={form.weightKg}
              onChange={(e) => setForm((p) => ({ ...p, weightKg: e.target.value }))}
            />
            <Input
              label="Age"
              type="number"
              min="10"
              max="120"
              value={form.age}
              onChange={(e) => setForm((p) => ({ ...p, age: e.target.value }))}
            />
            <Select
              label="Preferred Units"
              value={form.preferredUnitSystem}
              onChange={(e) => setForm((p) => ({ ...p, preferredUnitSystem: e.target.value }))}
            >
              <option value="metric">Metric (g, ml, kg)</option>
              <option value="imperial">Imperial</option>
            </Select>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
