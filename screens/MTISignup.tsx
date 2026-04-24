
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { db, signUp } from '../db';
import { UserRole, VerificationStatus } from '../types';

const MTISignup: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '', email: '', mtiName: '', mtiNum: '', address: '', city: '', state: '', pin: '', password: ''
  });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const userCredential = await signUp(formData.email, formData.password);
      const userId = userCredential.user.uid;
      const mtiId = `mti-${Date.now()}`;

      await db.addUser({
        id: userId,
        role: UserRole.MTI,
        name: formData.name,
        email: formData.email,
        mobile: '',
        status: 'active',
        createdAt: new Date().toISOString()
      });

      await db.addMTI({
        id: mtiId,
        userId,
        instituteName: formData.mtiName,
        mtiNumber: formData.mtiNum,
        address: formData.address,
        city: formData.city,
        state: formData.state,
        pin: formData.pin,
        verificationStatus: VerificationStatus.PENDING,
        status: 'active',
        createdAt: new Date().toISOString()
      });

      await db.addDocument({
        id: `doc-${Date.now()}`,
        mtiId: mtiId,
        documentType: 'Institute License',
        fileUrl: 'https://example.com/license.pdf',
        verified: false
      });

      alert('Registration submitted! Admin will verify your documents within 48 hours.');
      navigate('/login');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error creating account.');
    }
  };

  return (
    <div className="p-8 bg-white min-h-screen">
      <Link to="/login" className="mb-8 inline-block text-blue-900">← Back</Link>
      <h2 className="text-2xl font-bold text-blue-900 mb-6">MTI Registration</h2>
      <form onSubmit={handleSignup} className="space-y-3">
        <input placeholder="Admin Name" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
        <input placeholder="Official Email" type="email" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
        <input placeholder="Institute Name" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.mtiName} onChange={e => setFormData({...formData, mtiName: e.target.value})} />
        <input placeholder="MTI Registration Number" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.mtiNum} onChange={e => setFormData({...formData, mtiNum: e.target.value})} />
        <textarea placeholder="Address" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
        <div className="grid grid-cols-2 gap-2">
          <input placeholder="City" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} />
          <input placeholder="State" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.state} onChange={e => setFormData({...formData, state: e.target.value})} />
        </div>
        <input placeholder="PIN" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.pin} onChange={e => setFormData({...formData, pin: e.target.value})} />
        <div className="p-4 border-2 border-dashed border-slate-300 rounded-lg text-center">
          <p className="text-xs text-slate-500">Upload Institute License (PDF/JPG)</p>
          <input type="file" className="mt-2 text-xs" />
        </div>
        <input placeholder="Password" type="password" className="w-full p-3 bg-slate-50 rounded-lg ring-1 ring-slate-200" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
        {error && <p className="text-red-500 text-xs text-center">{error}</p>}
        <button type="submit" className="w-full bg-blue-900 text-white p-4 rounded-xl font-bold mt-4">Submit Registration</button>
      </form>
    </div>
  );
};

export default MTISignup;