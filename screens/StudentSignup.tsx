
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { db, signUp } from '../db';
import { UserRole } from '../types';

const StudentSignup: React.FC = () => {
  const [formData, setFormData] = useState({ name: '', email: '', mobile: '', password: '' });
  const [captcha, setCaptcha] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (captcha !== '1234') { setError('Invalid captcha'); return; }

    try {
      const userCredential = await signUp(formData.email, formData.password);
      const userId = userCredential.user.uid;

      await db.addUser({
        id: userId,
        role: UserRole.STUDENT,
        name: formData.name,
        email: formData.email,
        mobile: formData.mobile,
        status: 'active',
        createdAt: new Date().toISOString()
      });

      await db.addStudent({
        id: `s-${userId}`,
        userId,
        wishlist: [],
        profileData: {}
      });

      await db.addNotification(userId, 'System', 'Welcome to NavEd', 'Your student account is now active. Explore maritime courses now!');
      alert('Account created successfully! Please login.');
      navigate('/login');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error creating account.');
    }
  };

  return (
    <div className="p-8 bg-white min-h-screen">
      <Link to="/login" className="mb-8 inline-block text-blue-900">← Back</Link>
      <h2 className="text-3xl font-bold text-blue-900 mb-6">Create Student Profile</h2>
      <form onSubmit={handleSignup} className="space-y-4">
        <input 
          placeholder="Full Name" 
          className="w-full p-4 bg-slate-50 rounded-xl border-none ring-1 ring-slate-200"
          value={formData.name}
          onChange={(e) => setFormData({...formData, name: e.target.value})}
          required
        />
        <input 
          type="email" 
          placeholder="Email Address" 
          className="w-full p-4 bg-slate-50 rounded-xl border-none ring-1 ring-slate-200"
          value={formData.email}
          onChange={(e) => setFormData({...formData, email: e.target.value})}
          required
        />
        <input 
          placeholder="Mobile Number" 
          className="w-full p-4 bg-slate-50 rounded-xl border-none ring-1 ring-slate-200"
          value={formData.mobile}
          onChange={(e) => setFormData({...formData, mobile: e.target.value})}
          required
        />
        <input 
          type="password" 
          placeholder="Set Password" 
          className="w-full p-4 bg-slate-50 rounded-xl border-none ring-1 ring-slate-200"
          value={formData.password}
          onChange={(e) => setFormData({...formData, password: e.target.value})}
          required
        />
        
        <div className="flex items-center space-x-4 p-4 bg-blue-50 rounded-xl">
          <span className="font-bold text-blue-900 text-lg">1234</span>
          <input 
            placeholder="Type code" 
            className="flex-1 p-2 rounded-lg border-none ring-1 ring-blue-200"
            value={captcha}
            onChange={(e) => setCaptcha(e.target.value)}
            required
          />
        </div>

        {error && <p className="text-red-500 text-xs">{error}</p>}
        
        <button type="submit" className="w-full bg-blue-900 text-white p-4 rounded-xl font-bold">Sign Up</button>
      </form>
    </div>
  );
};

export default StudentSignup;