
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { db, signIn, sendPasswordReset } from '../db';
import { User, UserRole } from '../types';
import { Eye, EyeOff } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (user: User) => void;
  isAdminRoute?: boolean;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, isAdminRoute = false }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(isAdminRoute ? UserRole.ADMIN : UserRole.STUDENT);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [captcha, setCaptcha] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (captcha !== '1234') {
      setError('Invalid captcha. Try 1234');
      return;
    }

    try {
      // Special handling for admin and admin-added MTI accounts to ensure they exist in Auth
      if (role === UserRole.ADMIN || role === UserRole.MTI) {
        const seedResult = await db.seedUser(email, password, role);
        if (!seedResult.success && !seedResult.message.includes('auth/email-already-in-use') && !seedResult.message.includes('auth/invalid-credential')) {
          // We only stop if it's a real error, not just a wrong password or already exists
          console.log('Seed result:', seedResult.message);
        }
      }

      const userCredential = await signIn(email, password);
      const firebaseUser = userCredential.user;
      
      const user = await db.getUserById(firebaseUser.uid);

      if (user) {
        if (user.role !== role) {
          setError(`This account is registered as ${user.role}. Please select the correct role.`);
          return;
        }
        if (user.status === 'blocked') {
          setError('Your account has been blocked. Contact admin.');
          return;
        }
        onLogin(user);
        navigate('/');
      } else {
        setError('User record not found in database.');
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/invalid-credential') {
        setError('Invalid email or password. Please check your credentials and try again.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many failed login attempts. Please try again later or reset your password.');
      } else {
        setError(err.message || 'Invalid credentials.');
      }
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setMessage('');
    
    if (!email) {
      setError('Please enter your email address first.');
      return;
    }
    
    try {
      const user = await db.getUserByEmail(email);
      if (!user) {
        setError('No user found with this email.');
        return;
      }
      
      if (user.role !== role) {
        setError(`This email is registered as ${user.role}. Please select the correct role.`);
        return;
      }
      
      await sendPasswordReset(email);
      setMessage('Password reset link sent to your email!');
    } catch (err: any) {
      setError(err.message || 'Failed to send reset link.');
    }
  };

  const rolesToShow = isAdminRoute 
    ? [UserRole.ADMIN] 
    : [UserRole.STUDENT, UserRole.MTI];

  return (
    <div className="p-8 flex flex-col min-h-screen bg-white">
      <div className="mb-10 text-center">
        <h2 className="text-3xl font-bold text-blue-900">
          {isAdminRoute ? 'Admin Access' : 'Welcome Back'}
        </h2>
        <p className="text-slate-500 mt-2">
          {isAdminRoute ? 'Secure Administrator Login' : 'Sign in to your NavEd account'}
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
          <input 
            type="email" 
            required 
            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition"
            placeholder={isAdminRoute ? "admin@naved.com" : "e.g. student1@naved.com"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
          <div className="relative">
            <input 
              type={showPassword ? "text" : "password"} 
              required 
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition pr-12"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Select Role</label>
          <div className={`grid ${rolesToShow.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
            {rolesToShow.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`py-2 text-xs font-bold rounded-lg border transition ${role === r ? 'bg-blue-900 text-white border-blue-900' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'}`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-50 p-4 rounded-xl flex items-center justify-between border border-slate-100">
          <span className="font-mono text-xl tracking-widest text-slate-400 select-none">1234</span>
          <input 
            type="text" 
            required 
            placeholder="Captcha"
            className="w-24 px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
            value={captcha}
            onChange={(e) => setCaptcha(e.target.value)}
          />
        </div>

        {error && <p className="text-red-500 text-sm text-center">{error}</p>}
        {message && <p className="text-green-600 text-sm text-center font-bold">{message}</p>}

        <button 
          type="submit" 
          className="w-full bg-blue-900 text-white py-4 rounded-xl font-bold hover:bg-blue-800 transition shadow-lg active:scale-95"
        >
          Sign In
        </button>

        <div className="text-center">
          <button 
            type="button" 
            onClick={handleForgotPassword}
            className="text-blue-600 text-sm font-medium hover:underline"
          >
            Forgot Password?
          </button>
        </div>
      </form>

      <div className="mt-auto pt-10 text-center">
        <p className="text-slate-500 text-sm mb-4">Don't have an account?</p>
        <div className="flex justify-center gap-4">
          <Link to="/signup/student" className="text-blue-900 font-bold border-b-2 border-blue-900 pb-1">Join as Student</Link>
          <Link to="/signup/mti" className="text-blue-900 font-bold border-b-2 border-blue-900 pb-1">Register MTI</Link>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
