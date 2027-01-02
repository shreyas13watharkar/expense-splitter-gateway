import { useState } from 'react';
import { ArrowRight, Check, CreditCard, Layers, ShieldCheck, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setSubmitting(true);

    try {
      const response = await apiClient.post('/api/auth/login', { email, password });
      login(response.data.token, response.data.user);
      navigate('/');
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white md:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-12 text-white md:flex md:flex-col md:justify-between lg:p-16">
        <div className="absolute -right-28 -top-28 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-3 text-xl font-bold tracking-tight">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <Layers size={22} />
            </span>
            SplitGateway
          </Link>
          <div className="mt-24 max-w-lg">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-200">Expenses, in sync</p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">Split expenses smarter. Secured by an API Gateway.</h1>
            <p className="mt-5 max-w-md text-base leading-7 text-indigo-100/75">Keep group spending clear, balances fair, and every payment in one place.</p>
          </div>
          <div className="mt-12 space-y-4">
            <Feature icon={Check} title="ACID Expense Splitting" />
            <Feature icon={ShieldCheck} title="Sliding Window Rate Limiter" />
            <Feature icon={Wallet} title="Razorpay & UPI Settlements" />
          </div>
        </div>
        <p className="relative text-sm text-indigo-200/60">A clearer way to share the little things.</p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
          <div className="mb-8 md:hidden">
            <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold text-slate-900">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><Layers size={19} /></span>
              SplitGateway
            </Link>
          </div>
          <div className="mb-8">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CreditCard size={21} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
            <p className="mt-2 text-sm text-slate-500">Sign in to pick up where your group left off.</p>
          </div>

          {errorMessage && (
            <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium text-slate-700">Password</label>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                placeholder="Enter your password"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-500">
            New to SplitGateway? <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function Feature({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-3 text-sm text-indigo-50">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-emerald-300"><Icon size={17} /></span>
      <span>{title}</span>
    </div>
  );
}

export default LoginPage;
