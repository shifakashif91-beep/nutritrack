import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Leaf, Lock } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!token) {
      setError('Missing password reset token. Please request a new reset link.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password, confirmPassword });
      addToast(data.message || 'Password reset successfully!');
      navigate('/login');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F10] text-[#F5F7F6] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#171F20] p-7 sm:p-8 shadow-card">
        <Link to="/" className="inline-flex items-center gap-2 mb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-nt-accent text-[#06140E]">
            <Leaf className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold">NutriTrack</span>
        </Link>

        <h1 className="text-2xl font-extrabold">Set a new password</h1>
        <p className="mt-1 text-sm text-[#9AA8A3]">Enter your new password below.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <Input
            label="New Password"
            type="password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            label="Confirm New Password"
            type="password"
            placeholder="Repeat new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button type="submit" loading={loading} className="w-full py-2.5">
            <Lock className="h-4 w-4" />
            Reset Password
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#9AA8A3]">
          <Link to="/login" className="font-semibold text-nt-mint hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
