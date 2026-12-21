import assets from '../../config/assets';
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, ArrowRight, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AdminLogin() {
  const [username, setUsername] = useState('ecelldavjalandhar@gmail.com');
  const [password, setPassword] = useState('ecell@123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const res = await login(username.trim(), password);
    setSubmitting(false);

    if (res.success) {
      navigate('/admin/dashboard');
    } else {
      setError(res.message || 'Invalid email or password.');
    }
  };

  return (
    <div className="admin-login-page min-h-screen flex items-center justify-center px-4 py-16 bg-background">
      <div className="max-w-md w-full space-y-6">

        {/* Back Link */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Public Website</span>
        </Link>

        {/* Login Box */}
        <div className="admin-login-card rounded-3xl p-8 sm:p-10 bg-slate-900/95 border border-slate-700/80 shadow-2xl space-y-6 backdrop-blur-xl">

          <div className="text-center space-y-3">
            <img
              src={assets.logo}
              alt="E-Cell Official Logo"
              className="w-16 h-16 object-contain mx-auto drop-shadow-md"
            />
            <div>
              <h1 className="font-display font-black text-2xl text-white">
                E-Cell Admin Portal
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Executive authentication for DAV College E-Cell coordinators
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs text-slate-200 mb-1.5 block font-semibold">
                Admin Email or Username
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="admin-login-input w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-600 text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
                  placeholder="ecelldavjalandhar@gmail.com"
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-200 mb-1.5 block font-semibold">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="admin-login-input w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-600 text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 font-bold text-white text-xs shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Default Admin Hint */}
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-700/70 text-[11px] text-slate-300 text-center space-y-0.5">
            <div className="text-slate-400">Default Admin Credentials:</div>
            <div className="text-white font-mono font-semibold break-all">
              ecelldavjalandhar@gmail.com <span className="text-slate-400">/</span> ecell@123
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
