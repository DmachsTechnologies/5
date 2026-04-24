import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { User, UserRole } from './types';
import SplashScreen from './screens/SplashScreen';
import LoginScreen from './screens/LoginScreen';
import StudentSignup from './screens/StudentSignup';
import MTISignup from './screens/MTISignup';
import StudentDashboard from './screens/StudentDashboard';
import MTIDashboard from './screens/MTIDashboard';
import AdminDashboard from './screens/AdminDashboard';
import { auth, db, onAuthStateChanged } from './db';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Listen for Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Fetch user data from Firestore
        const currentUser = await db.getUserById(firebaseUser.uid);
        setUser(currentUser);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = (u: User) => {
    setUser(u);
    // No localStorage needed; Firebase Auth handles session
  };

  const handleLogout = async () => {
    await auth.signOut();
    setUser(null);
  };

  const handleUpdateUser = async (updatedUser: User) => {
    await db.updateUser(updatedUser.id, updatedUser);
    setUser(updatedUser);
  };

  if (loading) return <SplashScreen />;

  return (
    <Router>
      <div className="mobile-container bg-slate-50 shadow-2xl min-h-screen overflow-x-hidden">
        <Routes>
          <Route 
            path="/" 
            element={
              user ? (
                user.role === UserRole.STUDENT ? <Navigate to="/student" /> :
                user.role === UserRole.MTI ? <Navigate to="/mti" /> :
                <Navigate to="/admin" />
              ) : <Navigate to="/login" />
            } 
          />
          <Route path="/login" element={<LoginScreen onLogin={handleLogin} />} />
          <Route path="/admin-access" element={<LoginScreen onLogin={handleLogin} isAdminRoute={true} />} />
          <Route path="/signup/student" element={<StudentSignup />} />
          <Route path="/signup/mti" element={<MTISignup />} />

          <Route 
            path="/student/*" 
            element={user?.role === UserRole.STUDENT ? <StudentDashboard user={user} onLogout={handleLogout} onUpdateUser={handleUpdateUser} /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/mti/*" 
            element={user?.role === UserRole.MTI ? <MTIDashboard user={user} onLogout={handleLogout} /> : <Navigate to="/login" />} 
          />
          <Route 
            path="/admin/*" 
            element={user?.role === UserRole.ADMIN ? <AdminDashboard user={user} onLogout={handleLogout} /> : <Navigate to="/login" />} 
          />
        </Routes>
      </div>
    </Router>
  );
};

export default App;
