import { Dumbbell } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../../components/Alert';
import { useAuth } from '../../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      navigate('/store', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center sm:mb-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Dumbbell className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">FitOps Lite</h1>
          <p className="mt-1 text-sm text-slate-400">Create your customer account</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Register</h2>
          <p className="mt-1 text-sm text-slate-500">
            Public registrations always receive the customer role.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Alert type="error" message={error} onDismiss={() => setError('')} />

            <div>
              <label className="label" htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                className="input"
                placeholder="Aarav Mehta"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                type="email"
                required
                className="input"
                placeholder="aarav@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="reg-phone">Phone (for order notifications)</label>
              <input
                id="reg-phone"
                type="tel"
                className="input"
                placeholder="+919876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                className="input"
                placeholder="Minimum 8 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-accent w-full py-2.5">
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-emerald-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
