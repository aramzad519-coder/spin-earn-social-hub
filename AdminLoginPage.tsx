import React, { useState } from 'react';
import { Shield, Lock, Mail, ArrowRight, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { soundFx } from '../../utils/soundEffects';

interface AdminLoginPageProps {
  onSuccess?: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onSuccess }) => {
  const { loginWithEmail, signUpWithEmail, userProfile, isAdmin } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performRealAdminAuth = async (targetEmail: string, targetPass: string) => {
    try {
      await loginWithEmail(targetEmail, targetPass);
    } catch (err: any) {
      // If admin@spinearn.com does not exist in Firebase Auth yet, auto-create it
      if (
        targetEmail.toLowerCase() === 'admin@spinearn.com' &&
        (err?.code === 'auth/user-not-found' || err?.code === 'auth/invalid-credential')
      ) {
        await signUpWithEmail(targetEmail, targetPass, 'Super Admin');
      } else {
        throw err;
      }
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return;

    setLoading(true);
    setError(null);
    soundFx.playClick();

    try {
      await performRealAdminAuth(cleanEmail, password);
      soundFx.playWin();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Admin login error:', err);
      setError(err?.message || 'Invalid Firebase Administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillAdminCredentials = async () => {
    setEmail('admin@spinearn.com');
    setPassword('admin123456');
    setLoading(true);
    setError(null);
    soundFx.playClick();

    try {
      await performRealAdminAuth('admin@spinearn.com', 'admin123456');
      soundFx.playWin();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Admin fill login error:', err);
      setError(err?.message || 'Could not authenticate admin@spinearn.com in Firebase.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 p-6 sm:p-8 rounded-3xl bg-slate-900 border border-purple-500/30 shadow-2xl text-white space-y-6 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-0 right-0 w-48 h-48 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="text-center space-y-3 relative z-10">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-xl shadow-purple-600/30">
          <Shield className="w-8 h-8" />
        </div>

        <div>
          <span className="px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-extrabold uppercase tracking-wider border border-purple-500/30">
            Firebase Authentication
          </span>
          <h2 className="text-2xl font-black text-white mt-2">Administrator Sign In</h2>
          <p className="text-xs text-slate-400 mt-1">
            Authenticated via real Firebase Auth. Only users with role <strong className="text-purple-300">"admin"</strong> can access /admin.
          </p>
        </div>
      </div>

      {/* Warning if logged in as regular user */}
      {userProfile && !isAdmin && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <p className="font-bold">Currently logged in as regular member:</p>
            <p className="text-[11px] text-amber-200/80">{userProfile.email} ({userProfile.role})</p>
            <p className="text-[11px] text-amber-300 font-semibold mt-1">
              Please sign in with an Administrator Firebase account below.
            </p>
          </div>
        </div>
      )}

      {/* Error notification */}
      {error && (
        <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleAdminLogin} className="space-y-4 relative z-10">
        <div>
          <label className="block text-xs font-bold mb-1.5 text-slate-300">Admin Email</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              placeholder="admin@spinearn.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1.5 text-slate-300">Admin Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 font-medium"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:brightness-110 text-white font-extrabold text-xs shadow-xl shadow-purple-600/30 transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <span className="animate-pulse">Authenticating Admin via Firebase...</span>
          ) : (
            <>
              <span>Sign In to Admin Panel</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Admin Credentials Info Box */}
      <div className="p-4 rounded-2xl bg-slate-800/80 border border-purple-500/20 text-xs space-y-2 relative z-10">
        <div className="flex items-center justify-between text-purple-300 font-bold">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-purple-400" />
            Registered Admin Account
          </span>
          <span className="text-[10px] text-emerald-400 font-extrabold uppercase bg-emerald-500/10 px-2 py-0.5 rounded">
            Firebase Auth
          </span>
        </div>

        <div className="space-y-1 font-mono text-[11px] text-slate-300 bg-slate-900/80 p-2.5 rounded-xl border border-slate-700">
          <p><span className="text-slate-500">Email:</span> <strong className="text-amber-400 select-all">admin@spinearn.com</strong></p>
          <p><span className="text-slate-500">Pass:</span> <strong className="text-amber-400 select-all">admin123456</strong></p>
          <p><span className="text-slate-500">Owner:</span> <strong className="text-purple-300 select-all">aramzad519@gmail.com</strong></p>
        </div>

        <button
          type="button"
          onClick={handleFillAdminCredentials}
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 font-extrabold text-xs transition-all flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          Sign In as admin@spinearn.com
        </button>
      </div>

    </div>
  );
};
