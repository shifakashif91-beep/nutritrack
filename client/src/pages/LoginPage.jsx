import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(form);
      addToast(`Welcome back, ${user.name}!`);
      navigate('/dashboard');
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

        <h1 className="text-2xl font-extrabold">Welcome back</h1>
        <p className="mt-1 text-sm text-[#9AA8A3]">Sign in to view your meals, recipes, and nutrition progress.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <Input
            label="Email Address"
            id="login-email"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            required
          />
          <Input
            label="Password"
            id="login-password"
            type="password"
            placeholder="Your password"
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            required
          />

          <div className="flex justify-end -mt-2">
            <Link to="/forgot-password" className="text-xs font-medium text-nt-mint hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={loading} className="w-full py-2.5">
            Sign In
            <ArrowRight className="h-4 w-4" />
          </Button>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-[#171F20] px-2 text-[#9AA8A3]">or</span>
            </div>
          </div>

          <GoogleSignInButton
            onSuccess={async (credential) => {
              setError('');
              setLoading(true);
              try {
                const { user, isNewUser } = await loginWithGoogle(credential);
                addToast(`Welcome${isNewUser ? '' : ' back'}, ${user.name}!`);
                navigate(isNewUser ? '/profile' : '/dashboard');
              } catch (err) {
                setError(getApiErrorMessage(err));
              } finally {
                setLoading(false);
              }
            }}
            onError={(msg) => setError(msg)}
          />
        </form>

        <p className="mt-6 text-center text-sm text-[#9AA8A3]">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-nt-mint hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
