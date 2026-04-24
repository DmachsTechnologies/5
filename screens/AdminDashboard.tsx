
import React, { useState, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import { db } from '../db';
import { User, MTI, Application, VerificationStatus, Document, UserRole, Course, MTIRequest, MTIRequestStatus, ApplicationStatus, Student } from '../types';

interface Props { user: User; onLogout: () => void; }

const AdminDashboard: React.FC<Props> = ({ user, onLogout }) => {
  const [mtis, setMtis] = useState<MTI[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [stats, setStats] = useState({ students: 0, mtis: 0, apps: 0, payments: 0 });
  const [view, setView] = useState<'approvals' | 'mtis' | 'overview' | 'users' | 'requests' | 'courses' | 'applications' | 'settings' | 'students' | 'bulk'>(() => {
    return (localStorage.getItem('adminDashboardView') as any) || 'applications';
  });
  const [mtiFilter, setMtiFilter] = useState<string>('all');
  const [courseSearch, setCourseSearch] = useState('');
  const [durationFilter, setDurationFilter] = useState('');
  const [minFee, setMinFee] = useState<number | ''>('');
  const [maxFee, setMaxFee] = useState<number | ''>('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [userSearch, setUserSearch] = useState('');
  
  // Notification Modal State
  const [notifTarget, setNotifTarget] = useState<User | 'all' | null>(null);
  const [notifForm, setNotifForm] = useState({ title: '', message: '' });
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  // MTI Detail Modal State
  const [selectedMTI, setSelectedMTI] = useState<MTI | null>(null);
  const [mtiDocs, setMtiDocs] = useState<Document[]>([]);
  const [mtiCourses, setMtiCourses] = useState<Course[]>([]);
  const [mtiApplications, setMtiApplications] = useState<Application[]>([]);
  const [mtiAppFilter, setMtiAppFilter] = useState<ApplicationStatus | 'all'>('all');

  // MTI Requests State
  const [mtiRequests, setMtiRequests] = useState<MTIRequest[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<MTIRequest | null>(null);
  const [adminRemark, setAdminRemark] = useState('');

  // Course Detail State
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  // Student Detail State
  const [selectedStudent, setSelectedStudent] = useState<{user: User, student: Student} | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Handle hardware back button for modals
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (selectedCourse || selectedMTI || selectedStudent || selectedRequest) {
        setSelectedCourse(null);
        setSelectedMTI(null);
        setSelectedStudent(null);
        setSelectedRequest(null);
        // Prevent actual navigation back
        window.history.pushState(null, '', window.location.href);
      }
    };

    if (selectedCourse || selectedMTI || selectedStudent || selectedRequest) {
      window.history.pushState({ modalOpen: true }, '', window.location.href);
      window.addEventListener('popstate', handlePopState);
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedCourse, selectedMTI, selectedStudent, selectedRequest]);

  const adminFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    refresh();
    
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    localStorage.setItem('adminDashboardView', view);
  }, [view]);

  const refresh = async () => {
    const allMtis = await db.getMTIs();
    const allUsers = await db.getUsers();
    const allCourses = await db.getCourses();
    const allApps = await db.getApplications();
    const allRequests = await db.getMTIRequests();
    const allStudents = await db.getStudents();
    const allPayments = await db.getPayments();
    
    setMtis(allMtis);
    setUsers(allUsers);
    setStudents(allStudents);
    setCourses(allCourses);
    setApplications(allApps);
    setMtiRequests(allRequests.filter(r => r.status === MTIRequestStatus.PENDING || r.status === MTIRequestStatus.HOLD));
    setStats({
      students: allStudents.length,
      mtis: allMtis.length,
      apps: allApps.length,
      payments: allPayments.length
    });

    // Update selected MTI data if it's open
    if (selectedMTI) {
      const updatedMti = allMtis.find(m => m.id === selectedMTI.id);
      if (updatedMti) {
        setSelectedMTI(updatedMti);
        const allDocs = await db.getDocuments();
        setMtiDocs(allDocs.filter(d => d.mtiId === updatedMti.id));
        setMtiCourses(allCourses.filter(c => c.mtiId === updatedMti.id));
        setMtiApplications(allApps.filter(a => a.mtiId === updatedMti.id));
      }
    }
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleExportData = async () => {
    try {
      const allUsers = await db.getUsers();
      const allCourses = await db.getCourses();
      const allMtis = await db.getMTIs();
      const allStudents = await db.getStudents();
      const allApps = await db.getApplications();

      // Headers for CSV
      let csvContent = "Application ID,Student Name,Student Email,Student Mobile,Student Address,Course Name,Duration,Fee,Institute Name,Institute Code,Institute City,App Status,Applied At\n";

      allApps.forEach(app => {
        const studentObj = allStudents.find(s => s.id === app.studentId);
        const userObj = allUsers.find(u => u.id === (studentObj?.userId || (app.studentId.startsWith('s-') ? app.studentId.slice(2) : app.studentId)));
        const courseObj = allCourses.find(c => c.id === app.courseId);
        const mtiObj = allMtis.find(m => m.id === app.mtiId);

        const row = [
          app.id,
          userObj?.name || 'N/A',
          userObj?.email || 'N/A',
          userObj?.mobile || 'N/A',
          studentObj?.profileData?.address?.replace(/,/g, ' ') || 'N/A',
          courseObj?.courseName || 'N/A',
          courseObj?.duration || 'N/A',
          courseObj?.fee || 0,
          mtiObj?.instituteName || 'N/A',
          mtiObj?.mtiNumber || 'N/A',
          mtiObj?.city || 'N/A',
          app.status.toUpperCase(),
          new Date(app.appliedAt).toLocaleDateString()
        ].map(val => `"${val}"`).join(",");
        
        csvContent += row + "\n";
      });

      // Simple CSV triggers file download in browser
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `NavEd_Master_Report_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      showToast("Data exported successfully!");
    } catch (err) {
      showToast("Export failed", "error");
    }
  };

  const downloadSampleCSV = (type: 'mti' | 'course') => {
    const headers = type === 'mti' 
      ? 'email,password,instituteName,mtiNumber,mobile,address,city,state,pin'
      : 'courseName,duration,seatsAvailable,fee,eligibility,commencementDate,description,additionalDetails';
    
    const blob = new Blob([headers], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', `sample_${type}_import.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleBulkMTIUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        let successCount = 0;
        let errorCount = 0;
        const allMtis = await db.getMTIs();

        for (const row of results.data as any[]) {
          try {
            const { email, password, instituteName, mtiNumber, mobile, address, city, state, pin } = row;
            
            if (!email || !password || !instituteName) continue;

            // Check if user already exists
            let userRecord = await db.getUserByEmail(email);
            
            if (!userRecord) {
              // 1. Create User in Firestore (Auth will be handled on first login by seedUser in LoginScreen)
              const userId = `u_bulk_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
              await db.addUser({
                id: userId,
                email: email,
                name: instituteName,
                role: UserRole.MTI,
                mobile: mobile || '0000000000',
                status: 'active',
                createdAt: new Date().toISOString()
              });
              userRecord = await db.getUserByEmail(email);
            }

            if (!userRecord) {
              errorCount++;
              continue;
            }

            // 2. Check if MTI Profile already exists for this user
            const existingMti = allMtis.find(m => m.userId === userRecord!.id);
            if (existingMti) {
              console.log(`MTI profile already exists for ${email}`);
              successCount++; 
              continue;
            }

            // 3. Create MTI Profile
            const mtiId = `mti_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            await db.addMTI({
              id: mtiId,
              userId: userRecord.id,
              instituteName,
              mtiNumber,
              address,
              city,
              state,
              pin,
              verificationStatus: VerificationStatus.APPROVED,
              status: 'active',
              createdAt: new Date().toISOString()
            });

            successCount++;
          } catch (err) {
            console.error('Error processing row:', err);
            errorCount++;
          }
        }

        showToast(`Bulk MTI Onboarding Complete: ${successCount} success, ${errorCount} errors`);
        refresh();
        if (e.target) e.target.value = '';
      }
    });
  };

  const handleBulkCourseUpload = (e: React.ChangeEvent<HTMLInputElement>, mtiId: string) => {
    const file = e.target.files?.[0];
    if (!file || !mtiId) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        let successCount = 0;
        let errorCount = 0;

        for (const row of results.data as any[]) {
          try {
            const { courseName, duration, seatsAvailable, fee, eligibility, commencementDate, description, additionalDetails } = row;
            
            if (!courseName || !duration) continue;

            const courseId = `course_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            await db.addCourse({
              id: courseId,
              mtiId,
              courseName,
              duration,
              seatsAvailable: Number(seatsAvailable) || 0,
              fee: Number(fee) || 0,
              eligibility: eligibility || '',
              commencementDate: commencementDate || '',
              description: description || '',
              additionalDetails: additionalDetails || '',
              status: 'active',
              createdAt: new Date().toISOString()
            });

            successCount++;
          } catch (err) {
            console.error('Error processing row:', err);
            errorCount++;
          }
        }

        showToast(`Bulk Course Upload Complete: ${successCount} success, ${errorCount} errors`);
        refresh();
        if (e.target) e.target.value = '';
      }
    });
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTarget) return;

    try {
      if (notifTarget === 'all') {
        const allUsers = await db.getUsers();
        const studentUsers = allUsers.filter(u => u.role === UserRole.STUDENT);
        for (const s of studentUsers) {
          await db.addNotification(s.id, user.id, notifForm.title, notifForm.message);
        }
        showToast(`Broadcast sent to ${studentUsers.length} students`);
      } else {
        await db.addNotification(notifTarget.id, user.id, notifForm.title, notifForm.message);
        showToast(`Notification sent to ${notifTarget.name}`);
      }
      setNotifTarget(null);
      setNotifForm({ title: '', message: '' });
    } catch (err) {
      showToast('Failed to send notification', 'error');
    }
  };

  const [showAddCollege, setShowAddCollege] = useState(false);
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [newCollege, setNewCollege] = useState({
    instituteName: '',
    mtiNumber: '',
    address: '',
    city: '',
    state: '',
    pin: '',
    email: '',
    mobile: '',
    password: ''
  });
  const [newCourse, setNewCourse] = useState({
    courseName: '',
    duration: '',
    fee: 0,
    eligibility: '',
    description: '',
    seatsAvailable: 40,
    commencementDate: '',
    additionalDetails: ''
  });

  const handleAddCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const userId = `u-mti-${Date.now()}`;
      const mtiId = `mti-${Date.now()}`;
      
      // Create user record in Firestore
      await db.addUser({
        id: userId,
        email: newCollege.email,
        name: newCollege.instituteName,
        role: UserRole.MTI,
        mobile: newCollege.mobile,
        status: 'active',
        createdAt: new Date().toISOString()
      });

      // Special handling for the MTI user to ensure they can log in
      // We'll use a "seed" approach in the LoginScreen for these admin-added MTIs
      // For now, we just store the password in a temporary field if needed, 
      // but better to just have them use a default one or a "seed" logic.
      // Let's assume we'll use the provided password in a seedMTI function.

      const mtiData: MTI = {
        id: mtiId,
        userId: userId,
        instituteName: newCollege.instituteName,
        mtiNumber: newCollege.mtiNumber,
        address: newCollege.address,
        city: newCollege.city,
        state: newCollege.state,
        pin: newCollege.pin,
        verificationStatus: VerificationStatus.APPROVED,
        status: 'active',
        createdAt: new Date().toISOString()
      };
      
      await db.addMTI(mtiData);
      setMtis([...mtis, mtiData]);
      setShowAddCollege(false);
      setNewCollege({
        instituteName: '',
        mtiNumber: '',
        address: '',
        city: '',
        state: '',
        pin: '',
        email: '',
        mobile: '',
        password: ''
      });
      showToast('College added successfully. MTI can now log in.');
    } catch (error) {
      console.error("Error adding college:", error);
      showToast('Failed to add college', 'error');
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMTI) return;
    try {
      const courseId = `c-${Date.now()}`;
      const courseData: Course = {
        id: courseId,
        mtiId: selectedMTI.id,
        courseName: newCourse.courseName,
        duration: newCourse.duration,
        fee: newCourse.fee,
        eligibility: newCourse.eligibility,
        description: newCourse.description,
        seatsAvailable: newCourse.seatsAvailable,
        commencementDate: newCourse.commencementDate,
        additionalDetails: newCourse.additionalDetails,
        status: 'active',
        createdAt: new Date().toISOString()
      };
      
      await db.addCourse(courseData);
      setCourses([...courses, courseData]);
      setMtiCourses([...mtiCourses, courseData]);
      setShowAddCourse(false);
      setNewCourse({
        courseName: '',
        duration: '',
        fee: 0,
        eligibility: '',
        description: '',
        seatsAvailable: 40,
        commencementDate: '',
        additionalDetails: ''
      });
      showToast('Course added successfully');
    } catch (error) {
      console.error("Error adding course:", error);
      showToast('Failed to add course', 'error');
    }
  };

  const handleMTIClick = async (mti: MTI) => {
    setSelectedMTI(mti);
    const allDocs = await db.getDocuments();
    const allCourses = await db.getCourses();
    const allApps = await db.getApplications();
    setMtiDocs(allDocs.filter(d => d.mtiId === mti.id));
    setMtiCourses(allCourses.filter(c => c.mtiId === mti.id));
    setMtiApplications(allApps.filter(a => a.mtiId === mti.id));
    setMtiAppFilter('all');
  };

  const handleUpdateStatus = async (id: string, status: VerificationStatus) => {
    await db.updateMTIVerification(id, status);
    const allMtis = await db.getMTIs();
    const m = allMtis.find(item => item.id === id);
    if (m) {
      await db.addNotification(m.userId, user.id, 'Verification Status Updated', `Your MTI verification status has been updated to ${status.toUpperCase()}`);
      showToast(`MTI ${status} successfully`);
    }
    refresh();
  };

  const handleProcessRequest = async (status: MTIRequestStatus) => {
    if (!selectedRequest) return;
    await db.processMTIRequest(selectedRequest.id, status, adminRemark, user.id);
    showToast(`Request ${status} successfully`);
    setSelectedRequest(null);
    setAdminRemark('');
    refresh();
  };

  const handleBulkProcessRequests = async (status: MTIRequestStatus) => {
    if (mtiRequests.length === 0) return;
    if (!window.confirm(`Are you sure you want to ${status.toLowerCase()} all ${mtiRequests.length} requests in the queue?`)) return;
    
    try {
      for (const req of mtiRequests) {
        await db.processMTIRequest(req.id, status, `Bulk ${status.toLowerCase()} by admin`, user.id);
      }
      showToast(`All requests ${status.toLowerCase()} successfully`);
      refresh();
    } catch (err) {
      showToast('Failed to process bulk requests', 'error');
    }
  };

  const handleToggleHide = async (id: string) => {
    await db.toggleMTIVisibility(id);
    showToast('MTI visibility updated');
    refresh();
  };

  const handleToggleCourseHide = async (id: string) => {
    await db.toggleCourseVisibility(id);
    showToast('Course visibility updated');
    refresh();
  };

  const handleUpdateUserRole = async (userId: string, newRole: UserRole) => {
    await db.updateUser(userId, { role: newRole });
    showToast(`User role updated to ${newRole}`);
    refresh();
  };

  const handleUpdateUserStatus = async (userId: string, newStatus: 'active' | 'blocked') => {
    await db.updateUser(userId, { status: newStatus });
    showToast(`User status updated to ${newStatus}`);
    refresh();
  };

  const handleDeleteMTI = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this MTI? All associated courses and data will be removed.')) {
      await db.deleteMTI(id);
      showToast('MTI deleted successfully');
      setSelectedMTI(null);
      refresh();
    }
  };

  const handleAdminDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMTI) return;

    const docType = window.prompt("Enter Document Type (e.g., DG Shipping Approval):");
    if (!docType) {
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Data = event.target?.result as string;
      try {
        await db.addDocument({
          id: `doc-admin-${Date.now()}`,
          mtiId: selectedMTI.id,
          documentType: docType,
          fileUrl: base64Data,
          verified: true
        });
        showToast("Document uploaded and linked successfully");
        e.target.value = '';
        refresh();
      } catch (err) {
        showToast("Failed to upload document", "error");
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-20 relative">
      {toast && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl text-white text-sm font-bold animate-in fade-in slide-in-from-top-4 duration-300 ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.message}
        </div>
      )}

      <div className="bg-slate-900 p-6 pt-10 text-white rounded-b-[2.5rem] shadow-2xl relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/5 rounded-full blur-3xl"></div>
        <div className="flex justify-between items-center mb-8 relative z-10">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Admin Console</h1>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Master Control</p>
          </div>
          <button onClick={onLogout} className="bg-white/10 p-2.5 rounded-xl hover:bg-white/20 transition">
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 relative z-10">
           <div className="bg-slate-800/50 backdrop-blur p-3 rounded-2xl border border-white/5">
              <p className="text-[9px] text-slate-400 uppercase font-bold">Students</p>
              <p className="text-xl font-bold">{stats.students}</p>
           </div>
           <div className="bg-slate-800/50 backdrop-blur p-3 rounded-2xl border border-white/5">
              <p className="text-[9px] text-slate-400 uppercase font-bold">MTIs</p>
              <p className="text-xl font-bold">{stats.mtis}</p>
           </div>
           <div className="bg-slate-800/50 backdrop-blur p-3 rounded-2xl border border-white/5">
              <p className="text-[9px] text-slate-400 uppercase font-bold">Apps</p>
              <p className="text-xl font-bold">{stats.apps}</p>
           </div>
           <div className="bg-slate-800/50 backdrop-blur p-3 rounded-2xl border border-white/5">
              <p className="text-[9px] text-slate-400 uppercase font-bold">Fees</p>
              <p className="text-xl font-bold text-green-400">{stats.payments}</p>
           </div>
        </div>
      </div>

      <div className="p-4 space-y-6">
        <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-slate-100 overflow-x-auto no-scrollbar">
          <button onClick={() => setView('overview')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'overview' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>System</button>
          <button onClick={() => setView('applications')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'applications' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Admissions ({applications.length})</button>
          <button onClick={() => setView('students')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'students' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Student Management</button>
          <button onClick={() => setView('courses')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'courses' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Courses</button>
          <button onClick={() => setView('requests')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'requests' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>MTI Requests ({mtiRequests.length})</button>
          <button onClick={() => setView('approvals')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'approvals' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>KYC ({mtis.filter(m => m.verificationStatus === 'pending').length})</button>
          <button onClick={() => setView('mtis')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'mtis' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Colleges</button>
          <button onClick={() => setView('users')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'users' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Users</button>
          <button onClick={() => setView('bulk')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'bulk' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Bulk Import</button>
          <button onClick={() => setView('settings')} className={`flex-none px-6 py-3 text-xs font-bold rounded-xl transition ${view === 'settings' ? 'bg-slate-900 text-white' : 'text-slate-400'}`}>Settings</button>
        </div>

        {view === 'overview' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
               <h3 className="font-bold text-slate-800 mb-4">Master Operations</h3>
               <div className="grid grid-cols-1 gap-3 mb-4">
                  <button 
                    onClick={() => setNotifTarget('all')}
                    className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-sm shadow-lg shadow-blue-100 active:scale-95 transition"
                  >
                    Send Announcement to All Students
                  </button>
                  <button 
                    onClick={handleExportData}
                    className="w-full bg-white border-2 border-slate-900 text-slate-900 py-4 rounded-xl font-bold text-sm active:scale-95 transition flex items-center justify-center space-x-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                    <span>Export Master CSV Report</span>
                  </button>
               </div>
               <div className="space-y-4 pt-4 border-t border-slate-50">
                  <div className="flex items-center justify-between">
                     <span className="text-sm text-slate-500">College Verification Load</span>
                     <span className="text-xs font-bold text-orange-500">{mtis.filter(m => m.verificationStatus === 'pending').length} Pending</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                     <div className="bg-orange-500 h-full transition-all duration-500" style={{width: `${(mtis.filter(m => m.verificationStatus === 'pending').length / (mtis.length || 1)) * 100}%`}}></div>
                  </div>
               </div>
            </div>
          </div>
        )}

        {view === 'bulk' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="font-bold text-slate-800 mb-2">Bulk MTI Onboarding</h3>
              <p className="text-xs text-slate-500 mb-4">Upload a CSV file to register multiple Maritime Training Institutes at once. This will automatically create their login accounts.</p>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <button 
                  onClick={() => downloadSampleCSV('mti')}
                  className="flex-1 bg-slate-50 text-slate-700 py-3 rounded-xl font-bold text-xs border border-slate-200 hover:bg-slate-100 transition flex items-center justify-center space-x-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                  <span>Download MTI Sample CSV</span>
                </button>
                
                <label className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:bg-blue-700 transition flex items-center justify-center space-x-2 cursor-pointer">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>
                  <span>Upload MTI CSV</span>
                  <input type="file" accept=".csv" className="hidden" onChange={handleBulkMTIUpload} />
                </label>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="font-bold text-slate-800 mb-2">Bulk Course Upload</h3>
              <p className="text-xs text-slate-500 mb-4">Select an institute and upload a CSV file to publish multiple courses for them instantly.</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Select Target Institute</label>
                  <select 
                    id="bulk-course-mti-select"
                    className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition text-sm"
                  >
                    <option value="">Choose an Institute...</option>
                    {mtis.map(m => (
                      <option key={m.id} value={m.id}>{m.instituteName} ({m.mtiNumber})</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button 
                    onClick={() => downloadSampleCSV('course')}
                    className="flex-1 bg-slate-50 text-slate-700 py-3 rounded-xl font-bold text-xs border border-slate-200 hover:bg-slate-100 transition flex items-center justify-center space-x-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                    <span>Download Course Sample CSV</span>
                  </button>
                  
                  <label className="flex-1 bg-blue-900 text-white py-3 rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:bg-blue-800 transition flex items-center justify-center space-x-2 cursor-pointer">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>
                    <span>Upload Course CSV</span>
                    <input 
                      type="file" 
                      accept=".csv" 
                      className="hidden" 
                      onChange={(e) => {
                        const mtiId = (document.getElementById('bulk-course-mti-select') as HTMLSelectElement).value;
                        if (!mtiId) {
                          showToast('Please select an institute first', 'error');
                          e.target.value = '';
                          return;
                        }
                        handleBulkCourseUpload(e, mtiId);
                      }} 
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100">
              <h4 className="text-sm font-bold text-blue-900 mb-2 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                CSV Format Instructions
              </h4>
              <div className="space-y-3 text-xs text-blue-800/80 leading-relaxed">
                <p><strong>MTI Import:</strong> Ensure columns match the sample exactly. Passwords will be used for their initial login.</p>
                <p><strong>Course Import:</strong> Select the correct institute before uploading. Numeric fields (Fee, Seats) should be plain numbers.</p>
                <p><strong>Tip:</strong> Use Google Sheets or Excel to prepare your data, then "Save As CSV" before uploading here.</p>
              </div>
            </div>
          </div>
        )}

        {view === 'applications' && (
          <div className="space-y-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex justify-between items-center px-1">
              <h3 className="font-bold text-slate-800">Student Admissions</h3>
              <button 
                onClick={handleExportData}
                className="text-[10px] font-bold bg-slate-900 text-white px-3 py-1.5 rounded-lg uppercase tracking-wider"
              >
                Export All
              </button>
            </div>
            {applications.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-2xl border border-dashed border-slate-200">No applications registered in system</p> : 
              applications.map(app => {
                const studentUser = users.find(u => u.id === (app.studentId.startsWith('s-') ? app.studentId.slice(2) : app.studentId));
                const course = courses.find(c => c.id === app.courseId);
                const mti = mtis.find(m => m.id === app.mtiId);
                return (
                  <div key={app.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 animate-in fade-in duration-300">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center">
                         <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center font-bold mr-3 border-2 border-white shadow-sm">
                           {studentUser?.name[0] || '?'}
                         </div>
                         <div>
                            <h4 className="font-bold text-slate-900">{studentUser?.name}</h4>
                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight">Applied: {new Date(app.appliedAt).toLocaleDateString()}</p>
                         </div>
                      </div>
                      <span className={`text-[9px] font-bold px-3 py-1 rounded-full uppercase ${app.status === 'accepted' ? 'bg-green-50 text-green-600' : app.status === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-yellow-50 text-yellow-600'}`}>
                        {app.status}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-2xl space-y-1">
                      <p className="text-xs font-bold text-blue-900 line-clamp-1">{course?.courseName}</p>
                      <p className="text-[10px] text-slate-500 font-medium">@ {mti?.instituteName}</p>
                    </div>
                  </div>
                );
              })
            }
          </div>
        )}

        {view === 'students' && (
          <div className="space-y-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-1">
              <h3 className="font-bold text-slate-800">Student Management</h3>
              <div className="flex gap-2">
                <input 
                  placeholder="Search name/email..." 
                  className="bg-white border border-slate-200 text-xs rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                />
              </div>
            </div>
            {students.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-2xl border border-dashed border-slate-200">No students registered</p> : 
              students
                .filter(s => {
                  const u = users.find(user => user.id === s.userId);
                  if (!u) return false;
                  return u.name.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase());
                })
                .map(s => {
                  const u = users.find(user => user.id === s.userId);
                  if (!u) return null;
                  return (
                    <div key={s.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:shadow-md">
                      <div className="flex items-center">
                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center font-bold mr-4 border-2 border-white shadow-sm overflow-hidden">
                          {s.profileData?.profileImage ? (
                            <img src={s.profileData.profileImage} className="w-full h-full object-cover" alt="" />
                          ) : (
                            u.name[0]
                          )}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900">{u.name}</h4>
                          <p className="text-[10px] text-slate-400 uppercase font-bold tracking-tight">{u.email}</p>
                          <div className="flex items-center mt-1 space-x-2">
                            <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full uppercase ${u.status === 'active' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                              {u.status}
                            </span>
                            <span className="text-[8px] font-bold text-slate-400 uppercase">Joined: {new Date(u.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => setSelectedStudent({user: u, student: s})}
                          className="bg-slate-50 text-slate-600 text-[10px] font-bold px-4 py-2 rounded-xl hover:bg-slate-100 transition"
                        >
                          View Details
                        </button>
                        <button 
                          onClick={() => handleUpdateUserStatus(u.id, u.status === 'active' ? 'blocked' : 'active')}
                          className={`text-[10px] font-bold px-4 py-2 rounded-xl transition ${u.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}
                        >
                          {u.status === 'active' ? 'Block' : 'Unblock'}
                        </button>
                      </div>
                    </div>
                  );
                })
            }
          </div>
        )}

        {view === 'courses' && (
          <div className="space-y-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex flex-col gap-4 px-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="font-bold text-slate-800 text-lg">Master Course Catalog</h3>
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      setCourseSearch('');
                      setDurationFilter('');
                      setMinFee('');
                      setMaxFee('');
                      setMtiFilter('all');
                    }}
                    className="text-[10px] font-bold text-blue-600 uppercase tracking-widest px-2"
                  >
                    Reset Filters
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <input 
                    placeholder="Search course name..." 
                    className="w-full bg-white border border-slate-200 text-xs rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm"
                    value={courseSearch}
                    onChange={e => setCourseSearch(e.target.value)}
                  />
                  <svg className="w-4 h-4 absolute right-3 top-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                </div>

                <select 
                  value={mtiFilter} 
                  onChange={(e) => setMtiFilter(e.target.value)}
                  className="bg-white border border-slate-200 text-[10px] font-bold uppercase rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm"
                >
                  <option value="all">All Institutes</option>
                  {mtis.map(m => (
                    <option key={m.id} value={m.id}>{m.instituteName}</option>
                  ))}
                </select>

                <select 
                  value={durationFilter} 
                  onChange={(e) => setDurationFilter(e.target.value)}
                  className="bg-white border border-slate-200 text-[10px] font-bold uppercase rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm"
                >
                  <option value="">All Durations</option>
                  <option value="1 Year">1 Year</option>
                  <option value="6 Months">6 Months</option>
                  <option value="4 Months">4 Months</option>
                  <option value="2 Months">2 Months</option>
                </select>

                <div className="flex gap-2">
                  <input 
                    type="number"
                    placeholder="Min Fee" 
                    className="w-1/2 bg-white border border-slate-200 text-xs rounded-xl px-3 py-3 outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm"
                    value={minFee}
                    onChange={e => setMinFee(e.target.value === '' ? '' : Number(e.target.value))}
                  />
                  <input 
                    type="number"
                    placeholder="Max Fee" 
                    className="w-1/2 bg-white border border-slate-200 text-xs rounded-xl px-3 py-3 outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm"
                    value={maxFee}
                    onChange={e => setMaxFee(e.target.value === '' ? '' : Number(e.target.value))}
                  />
                </div>
              </div>
            </div>

            {courses.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-2xl border border-dashed border-slate-200">No courses published yet</p> : 
              courses
                .filter(c => {
                  const matchesMti = mtiFilter === 'all' || c.mtiId === mtiFilter;
                  const matchesSearch = c.courseName.toLowerCase().includes(courseSearch.toLowerCase());
                  const matchesDuration = !durationFilter || c.duration.includes(durationFilter);
                  const matchesMinFee = minFee === '' || c.fee >= minFee;
                  const matchesMaxFee = maxFee === '' || c.fee <= maxFee;
                  return matchesMti && matchesSearch && matchesDuration && matchesMinFee && matchesMaxFee;
                })
                .map(c => {
                  const college = mtis.find(m => m.id === c.mtiId);
                  return (
                    <div key={c.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex justify-between items-center group">
                      <div className="flex-1 cursor-pointer" onClick={() => setSelectedCourse(c)}>
                        <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition">{c.courseName}</h4>
                        <p className="text-[10px] text-blue-500 font-bold uppercase tracking-tight mb-1">{college?.instituteName}</p>
                        <p className="text-xs text-slate-500">₹{c.fee.toLocaleString()} • {c.duration}</p>
                        {c.status === 'hidden' && <span className="text-[8px] font-bold bg-slate-100 text-slate-400 px-2 py-0.5 rounded-full mt-1 inline-block">HIDDEN BY ADMIN</span>}
                      </div>
                      <div className="flex items-center space-x-2">
                         <button 
                          onClick={() => handleToggleCourseHide(c.id)}
                          className={`p-3 rounded-2xl transition shadow-sm ${c.status === 'hidden' ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-400 hover:text-red-500'}`}
                          title={c.status === 'hidden' ? 'Make Visible' : 'Hide Course'}
                         >
                           {c.status === 'hidden' ? (
                             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                           ) : (
                             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>
                           )}
                         </button>
                      </div>
                    </div>
                  );
                })
            }
          </div>
        )}

        {view === 'requests' && (
          <div className="space-y-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
              <h3 className="font-bold text-slate-800 text-lg">MTI Approval Queue</h3>
              {mtiRequests.length > 0 && (
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleBulkProcessRequests(MTIRequestStatus.APPROVED)}
                    className="bg-green-600 text-white text-[10px] font-bold px-3 py-2 rounded-xl shadow-lg active:scale-95 transition uppercase tracking-widest"
                  >
                    Approve All
                  </button>
                  <button 
                    onClick={() => handleBulkProcessRequests(MTIRequestStatus.REJECTED)}
                    className="bg-red-600 text-white text-[10px] font-bold px-3 py-2 rounded-xl shadow-lg active:scale-95 transition uppercase tracking-widest"
                  >
                    Reject All
                  </button>
                  <button 
                    onClick={() => handleBulkProcessRequests(MTIRequestStatus.HOLD)}
                    className="bg-orange-600 text-white text-[10px] font-bold px-3 py-2 rounded-xl shadow-lg active:scale-95 transition uppercase tracking-widest"
                  >
                    Hold All
                  </button>
                </div>
              )}
            </div>
            {mtiRequests.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-2xl border border-dashed border-slate-200">No pending requests for review</p> : 
              mtiRequests.map(req => {
                const requestingMti = mtis.find(m => m.id === req.mtiId);
                return (
                  <div key={req.id} onClick={() => setSelectedRequest(req)} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 cursor-pointer hover:shadow-md active:scale-98 transition group">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition">{req.requestType.replace('_', ' ')}</h4>
                        <p className="text-[10px] text-blue-500 font-bold uppercase mt-1 tracking-tight">{requestingMti?.instituteName}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest shadow-sm ${req.status === MTIRequestStatus.HOLD ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>
                        {req.status === MTIRequestStatus.HOLD ? 'On Hold' : 'Pending Review'}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                       <p className="text-xs text-slate-500 italic line-clamp-1">"{req.reason}"</p>
                       <p className="text-[9px] text-slate-400 font-bold uppercase">{new Date(req.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                );
              })
            }
          </div>
        )}

        {view === 'users' && (
          <div className="space-y-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-1">
              <h3 className="font-bold text-slate-800">User Management</h3>
              <div className="flex gap-2">
                <input 
                  placeholder="Search name/email..." 
                  className="bg-white border border-slate-200 text-xs rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                />
                <select 
                  value={roleFilter} 
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="bg-white border border-slate-200 text-[10px] font-bold uppercase rounded-xl px-3 py-2 outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value={UserRole.STUDENT}>Students</option>
                  <option value={UserRole.MTI}>MTIs</option>
                  <option value={UserRole.INSTRUCTOR}>Instructors</option>
                  <option value={UserRole.ADMIN}>Admins</option>
                </select>
              </div>
            </div>
            {users.length === 0 ? <p className="text-center text-slate-400 py-10">No users found</p> : 
              users
                .filter(u => (roleFilter === 'all' || u.role === roleFilter) && (u.name.toLowerCase().includes(userSearch.toLowerCase()) || u.email.toLowerCase().includes(userSearch.toLowerCase())))
                .map(u => (
                  <div key={u.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center font-bold text-slate-500 mr-3 uppercase border-2 border-white shadow-sm">
                        {u.name[0]}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900">{u.name}</h4>
                        <p className="text-[10px] text-slate-400">{u.email} • <span className="uppercase font-bold text-blue-600">{u.role}</span></p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select 
                        value={u.role}
                        onChange={(e) => handleUpdateUserRole(u.id, e.target.value as UserRole)}
                        className="text-[10px] font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 outline-none"
                      >
                        <option value={UserRole.STUDENT}>Student</option>
                        <option value={UserRole.MTI}>MTI</option>
                        <option value={UserRole.INSTRUCTOR}>Instructor</option>
                        <option value={UserRole.ADMIN}>Admin</option>
                      </select>
                      <button 
                        onClick={() => handleUpdateUserStatus(u.id, u.status === 'active' ? 'blocked' : 'active')}
                        className={`text-[10px] font-bold px-3 py-1 rounded-lg transition ${u.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}
                      >
                        {u.status === 'active' ? 'Block' : 'Unblock'}
                      </button>
                      <button 
                        onClick={() => setNotifTarget(u)}
                        className="bg-blue-900 text-white p-2 rounded-lg shadow-md hover:bg-blue-800 transition"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
                      </button>
                    </div>
                  </div>
                ))
            }
          </div>
        )}

        {view === 'settings' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <h3 className="font-bold text-slate-800 px-1">System Settings</h3>
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-6">
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Maintenance Mode</h4>
                  <p className="text-[10px] text-slate-500">Disable student and MTI access temporarily</p>
                </div>
                <button className="w-12 h-6 bg-slate-300 rounded-full relative transition-colors duration-200 focus:outline-none">
                  <span className="absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform duration-200 transform translate-x-0"></span>
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">New Registrations</h4>
                  <p className="text-[10px] text-slate-500">Allow new students and MTIs to sign up</p>
                </div>
                <button className="w-12 h-6 bg-green-500 rounded-full relative transition-colors duration-200 focus:outline-none">
                  <span className="absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform duration-200 transform translate-x-6"></span>
                </button>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Global Announcement</h4>
                <textarea 
                  placeholder="Enter message to display on all dashboards..." 
                  className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition text-sm resize-none"
                  rows={3}
                />
                <button className="mt-3 w-full bg-slate-900 text-white py-3 rounded-xl font-bold text-xs shadow-lg active:scale-95 transition">Update Announcement</button>
              </div>
            </div>
          </div>
        )}

        {(view === 'approvals' || view === 'mtis') && (
          <div className="space-y-4 animate-in slide-in-from-bottom duration-300">
             <div className="flex justify-between items-center px-1">
               <h3 className="font-bold text-slate-800">{view === 'approvals' ? 'KYC Verification Queue' : 'Verified Maritime Institutes'}</h3>
               {view === 'mtis' && (
                 <button 
                  onClick={() => setShowAddCollege(true)}
                  className="bg-blue-900 text-white text-[10px] font-bold px-4 py-2 rounded-xl shadow-lg active:scale-95 transition"
                 >
                   + Add College
                 </button>
               )}
             </div>
             {(view === 'approvals' ? mtis.filter(m => m.verificationStatus === 'pending') : mtis).length === 0 ? <p className="text-center text-slate-400 py-10">Empty list</p> : 
               (view === 'approvals' ? mtis.filter(m => m.verificationStatus === 'pending') : mtis).map(m => (
                 <button 
                  key={m.id} 
                  onClick={() => handleMTIClick(m)}
                  className="w-full text-left bg-white p-5 rounded-3xl shadow-sm border border-slate-100 active:scale-[0.98] transition group relative overflow-hidden flex items-center justify-between"
                 >
                    <div>
                      <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition">{m.instituteName}</h4>
                      <p className="text-xs text-slate-500 mt-1">MTI: {m.mtiNumber} • {m.city}</p>
                      {m.status === 'hidden' && <span className="text-[8px] font-bold bg-slate-100 text-slate-400 px-2 py-0.5 rounded-full mt-2 inline-block">HIDDEN FROM STUDENTS</span>}
                    </div>
                    <svg className="w-6 h-6 text-slate-200 group-hover:text-blue-300 transition" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
                 </button>
               ))
             }
          </div>
        )}
      </div>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar animate-in zoom-in">
            <div className="flex justify-between items-start">
              <div className="flex items-center">
                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-bold mr-4 border-2 border-white shadow-sm overflow-hidden">
                  {selectedStudent.student.profileData?.profileImage ? (
                    <img src={selectedStudent.student.profileData.profileImage} className="w-full h-full object-cover" alt="" />
                  ) : (
                    selectedStudent.user.name[0]
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{selectedStudent.user.name}</h3>
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mt-1">{selectedStudent.user.role}</p>
                </div>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="text-slate-400 hover:text-slate-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Contact Information</h4>
                <div className="space-y-2">
                  <p className="text-sm text-slate-700"><strong>Email:</strong> {selectedStudent.user.email}</p>
                  <p className="text-sm text-slate-700"><strong>Mobile:</strong> {selectedStudent.user.mobile}</p>
                  <p className="text-sm text-slate-700"><strong>Address:</strong> {selectedStudent.student.profileData?.address || 'Not provided'}</p>
                </div>
              </div>

              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Academic Details</h4>
                <div className="space-y-2">
                  <p className="text-sm text-slate-700"><strong>Education:</strong> {selectedStudent.student.profileData?.education || 'Not provided'}</p>
                  <p className="text-sm text-slate-700"><strong>Date of Birth:</strong> {selectedStudent.student.profileData?.dob || 'Not provided'}</p>
                </div>
              </div>

              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Account Management</h4>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-600 font-bold uppercase">Role</span>
                    <select 
                      value={selectedStudent.user.role}
                      onChange={(e) => handleUpdateUserRole(selectedStudent.user.id, e.target.value as UserRole)}
                      className="text-[10px] font-bold bg-white border border-slate-200 rounded-lg px-3 py-1.5 outline-none"
                    >
                      <option value={UserRole.STUDENT}>Student</option>
                      <option value={UserRole.MTI}>MTI</option>
                      <option value={UserRole.INSTRUCTOR}>Instructor</option>
                      <option value={UserRole.ADMIN}>Admin</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-600 font-bold uppercase">Status</span>
                    <button 
                      onClick={() => handleUpdateUserStatus(selectedStudent.user.id, selectedStudent.user.status === 'active' ? 'blocked' : 'active')}
                      className={`text-[10px] font-bold px-4 py-1.5 rounded-lg transition ${selectedStudent.user.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}
                    >
                      {selectedStudent.user.status === 'active' ? 'Block Account' : 'Unblock Account'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Documents</h4>
                <div className="grid grid-cols-1 gap-2">
                  {selectedStudent.student.profileData?.documents ? Object.entries(selectedStudent.student.profileData.documents).map(([key, val]) => (
                    <div key={key} className="flex justify-between items-center bg-white p-2 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-700 uppercase">{key}</span>
                      <a href={val} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 font-bold">View File</a>
                    </div>
                  )) : <p className="text-[10px] text-slate-400">No documents uploaded</p>}
                </div>
              </div>
            </div>

            <button 
              onClick={() => setSelectedStudent(null)} 
              className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
      {selectedCourse && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in" onClick={() => setSelectedCourse(null)}>
           <div 
             className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] animate-in zoom-in flex flex-col"
             onClick={e => e.stopPropagation()}
           >
              {/* Sticky Header */}
              <div className="p-8 pb-4 border-b border-slate-50 flex justify-between items-start shrink-0">
                <div>
                  <h3 className="text-2xl font-extrabold text-blue-900 leading-tight">{selectedCourse.courseName}</h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{mtis.find(m => m.id === selectedCourse.mtiId)?.instituteName}</p>
                </div>
                <button onClick={() => setSelectedCourse(null)} className="text-slate-300 hover:text-slate-600 transition p-1">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="p-8 py-4 space-y-4 overflow-y-auto flex-1">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                   <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Eligibility Criteria</p>
                   <p className="text-xs font-bold text-slate-900 leading-relaxed">{selectedCourse.eligibility}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                   <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <p className="text-[8px] font-bold text-slate-400 uppercase mb-1">Tuition Fee</p>
                      <p className="text-sm font-bold text-slate-900 text-blue-600">₹{selectedCourse.fee.toLocaleString()}</p>
                   </div>
                   <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <p className="text-[8px] font-bold text-slate-400 uppercase mb-1">Duration</p>
                      <p className="text-sm font-bold text-slate-900">{selectedCourse.duration}</p>
                   </div>
                </div>

                <div className="bg-blue-50/30 p-5 rounded-2xl border border-blue-100/50">
                  <p className="text-[10px] font-bold text-blue-400 uppercase mb-2 tracking-widest">Course Description</p>
                  <p className="text-[13px] text-slate-700 leading-relaxed font-medium">
                    {selectedCourse.description || "Comprehensive details for this course are currently being updated by the institute."}
                  </p>
                </div>
                
                {selectedCourse.additionalDetails && (
                  <div className="p-2 border-t border-slate-50 pt-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Additional Info</p>
                    <p className="text-xs text-slate-500 whitespace-pre-wrap">{selectedCourse.additionalDetails}</p>
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="p-8 pt-4 border-t border-slate-50 bg-white shrink-0">
                <div className="flex flex-col space-y-3">
                   <button 
                    onClick={() => { handleToggleCourseHide(selectedCourse.id); setSelectedCourse(null); }}
                    className={`w-full font-bold py-4 rounded-2xl shadow-lg transition active:scale-95 flex items-center justify-center space-x-2 ${selectedCourse.status === 'hidden' ? 'bg-green-600 text-white' : 'bg-red-50 text-red-600'}`}
                   >
                     {selectedCourse.status === 'hidden' ? (
                       <>
                         <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                         <span>Enable Visibility</span>
                       </>
                     ) : (
                       <>
                         <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>
                         <span>Hide Course from Portal</span>
                       </>
                     )}
                   </button>
                   <button 
                    onClick={() => setSelectedCourse(null)} 
                    className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm shadow-xl active:scale-95 transition"
                   >
                     Close View
                   </button>
                </div>
              </div>
           </div>
        </div>
      )}

      {/* MTI Request Detail Modal - Enhanced Payload Display */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar animate-in zoom-in duration-300">
            <div className="text-center">
               <h3 className="text-xl font-bold text-slate-900">Review content Request</h3>
               <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mt-1">Ref: {selectedRequest.id}</p>
            </div>
            
            <div className="space-y-4">
              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <div className="flex justify-between items-center mb-3">
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</p>
                   <span className="text-[10px] font-bold bg-blue-900 text-white px-3 py-1 rounded-full uppercase">{selectedRequest.requestType.replace('_', ' ')}</span>
                </div>
                
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Justification from MTI</p>
                <p className="text-sm text-slate-700 italic font-medium leading-relaxed bg-white p-3 rounded-2xl border border-slate-100">"{selectedRequest.reason}"</p>
              </div>

              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Proposed Changes (Payload)</p>
                <div className="bg-slate-900 p-5 rounded-3xl overflow-x-auto text-[11px] font-mono whitespace-pre text-green-400 shadow-inner max-h-[200px] border border-slate-800">
                  {JSON.stringify(selectedRequest.payload, null, 2)}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-blue-600 uppercase ml-1">Admin Remark</label>
                <textarea 
                  rows={2} 
                  placeholder="Reason for approval/rejection..." 
                  className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 text-sm mt-1 transition"
                  value={adminRemark}
                  onChange={e => setAdminRemark(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button onClick={() => handleProcessRequest(MTIRequestStatus.APPROVED)} className="bg-green-600 text-white font-bold py-4 rounded-2xl shadow-xl shadow-green-100 active:scale-95 transition">Apply & Approve</button>
                <button onClick={() => handleProcessRequest(MTIRequestStatus.REJECTED)} className="bg-red-50 text-red-600 font-bold py-4 rounded-2xl active:scale-95 transition border border-red-100">Reject Request</button>
              </div>
              <button onClick={() => handleProcessRequest(MTIRequestStatus.HOLD)} className="w-full bg-orange-600 text-white font-bold py-4 rounded-2xl shadow-xl shadow-orange-100 active:scale-95 transition mt-3">Put on Hold</button>
              <button onClick={() => setSelectedRequest(null)} className="w-full text-slate-400 text-[10px] py-4 font-bold uppercase tracking-widest">Close Review Panel</button>
            </div>
          </div>
        </div>
      )}

      {/* Push Notification Modal */}
      {notifTarget && (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in duration-300">
           <form onSubmit={handleSendNotification} className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-4 shadow-2xl animate-in zoom-in duration-300">
              <div className="text-center">
                 <h3 className="text-xl font-bold text-slate-900">Broadcast Portal Message</h3>
                 <p className="text-xs text-slate-500 mt-1">Target: <span className="font-bold text-blue-900 uppercase">{notifTarget === 'all' ? 'All Registered Students' : notifTarget.name}</span></p>
              </div>

              <div className="space-y-3">
                 <input 
                  required
                  placeholder="Notification Subject" 
                  className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition"
                  value={notifForm.title}
                  onChange={e => setNotifForm({...notifForm, title: e.target.value})}
                 />
                 <textarea 
                  required
                  rows={4}
                  placeholder="Enter message for user inbox..." 
                  className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition resize-none"
                  value={notifForm.message}
                  onChange={e => setNotifForm({...notifForm, message: e.target.value})}
                 />
              </div>

              <div className="flex flex-col space-y-2 pt-2">
                 <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Send to Inbox</button>
                 <button type="button" onClick={() => setNotifTarget(null)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase">Cancel</button>
              </div>
           </form>
        </div>
      )}

      {/* MTI Detail Modal */}
      {selectedMTI && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in" onClick={() => setSelectedMTI(null)}>
          <div 
            className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] animate-in zoom-in flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="p-8 pb-4 border-b border-slate-50 flex justify-between items-start shrink-0">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">{selectedMTI.instituteName}</h3>
                <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mt-1">MTI No: {selectedMTI.mtiNumber}</p>
              </div>
              <button onClick={() => setSelectedMTI(null)} className="text-slate-300 hover:text-slate-600 transition p-1">
                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-8 py-4 space-y-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Institute Details</h4>
                    <p className="text-sm text-slate-700"><strong>Address:</strong> {selectedMTI.address}</p>
                    <p className="text-sm text-slate-700"><strong>Location:</strong> {selectedMTI.city}, {selectedMTI.state} - {selectedMTI.pin}</p>
                    <p className="text-sm text-slate-700 mt-2">
                      <strong>Status:</strong> 
                      <span className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${selectedMTI.verificationStatus === VerificationStatus.APPROVED ? 'bg-green-100 text-green-700' : selectedMTI.verificationStatus === VerificationStatus.REJECTED ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {selectedMTI.verificationStatus}
                      </span>
                    </p>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Actions</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedMTI.verificationStatus === VerificationStatus.PENDING && (
                        <>
                          <button onClick={() => handleUpdateStatus(selectedMTI.id, VerificationStatus.APPROVED)} className="bg-green-600 text-white text-[10px] font-bold px-4 py-2 rounded-xl shadow-md">Approve KYC</button>
                          <button onClick={() => handleUpdateStatus(selectedMTI.id, VerificationStatus.REJECTED)} className="bg-red-600 text-white text-[10px] font-bold px-4 py-2 rounded-xl shadow-md">Reject KYC</button>
                        </>
                      )}
                      <button onClick={() => handleToggleHide(selectedMTI.id)} className={`text-[10px] font-bold px-4 py-2 rounded-xl shadow-md ${selectedMTI.status === 'hidden' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
                        {selectedMTI.status === 'hidden' ? 'Make Visible' : 'Hide MTI'}
                      </button>
                      <button onClick={() => handleDeleteMTI(selectedMTI.id)} className="bg-red-50 text-red-600 text-[10px] font-bold px-4 py-2 rounded-xl border border-red-100">Delete MTI</button>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Documents ({mtiDocs.length})</h4>
                      <button 
                        onClick={() => adminFileInputRef.current?.click()}
                        className="text-[10px] font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-1 rounded-lg hover:bg-blue-100 transition"
                      >
                        + Upload
                      </button>
                      <input 
                        type="file" 
                        ref={adminFileInputRef} 
                        className="hidden" 
                        onChange={handleAdminDocUpload}
                        accept=".pdf,.jpg,.jpeg,.png"
                      />
                    </div>
                    <div className="space-y-2">
                      {mtiDocs.length === 0 ? <p className="text-[10px] text-slate-400">No documents uploaded</p> : 
                        mtiDocs.map(doc => (
                          <div key={doc.id} className="flex justify-between items-center bg-white p-2 rounded-lg border border-slate-100">
                            <span className="text-[10px] font-bold text-slate-700 truncate max-w-[150px]">{doc.documentType}</span>
                            <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 font-bold">View</a>
                          </div>
                        ))
                      }
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Courses ({mtiCourses.length})</h4>
                      <button 
                        onClick={() => setShowAddCourse(true)}
                        className="text-[10px] font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-1 rounded-lg hover:bg-blue-100 transition"
                      >
                        + Add Course
                      </button>
                    </div>
                    <div className="space-y-2 max-h-[200px] overflow-y-auto no-scrollbar">
                      {mtiCourses.length === 0 ? <p className="text-[10px] text-slate-400">No courses listed</p> : 
                        mtiCourses.map(course => (
                          <div key={course.id} className="bg-white p-2 rounded-lg border border-slate-100">
                            <p className="text-[10px] font-bold text-slate-900">{course.courseName}</p>
                            <p className="text-[8px] text-slate-500">₹{course.fee.toLocaleString()} • {course.duration}</p>
                          </div>
                        ))
                      }
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Applications ({mtiApplications.length})</h4>
                      <select 
                        value={mtiAppFilter}
                        onChange={(e) => setMtiAppFilter(e.target.value as any)}
                        className="text-[8px] font-bold bg-white border border-slate-200 rounded px-1 py-0.5 outline-none"
                      >
                        <option value="all">All</option>
                        <option value={ApplicationStatus.PENDING}>Pending</option>
                        <option value={ApplicationStatus.ACCEPTED}>Accepted</option>
                        <option value={ApplicationStatus.REJECTED}>Rejected</option>
                      </select>
                    </div>
                    <div className="space-y-2 max-h-[250px] overflow-y-auto no-scrollbar">
                      {mtiApplications.filter(a => mtiAppFilter === 'all' || a.status === mtiAppFilter).length === 0 ? 
                        <p className="text-[10px] text-slate-400">No applications found</p> : 
                        mtiApplications
                          .filter(a => mtiAppFilter === 'all' || a.status === mtiAppFilter)
                          .map(app => {
                            const studentUser = users.find(u => u.id === (app.studentId.startsWith('s-') ? app.studentId.slice(2) : app.studentId));
                            const course = mtiCourses.find(c => c.id === app.courseId);
                            return (
                              <div key={app.id} className="bg-white p-2 rounded-lg border border-slate-100">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <p className="text-[10px] font-bold text-slate-900">{studentUser?.name || 'Unknown'}</p>
                                    <p className="text-[8px] text-blue-600 font-bold">{course?.courseName || 'Unknown Course'}</p>
                                  </div>
                                  <span className={`text-[7px] font-bold px-1.5 py-0.5 rounded-full uppercase ${app.status === ApplicationStatus.ACCEPTED ? 'bg-green-100 text-green-700' : app.status === ApplicationStatus.REJECTED ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                    {app.status}
                                  </span>
                                </div>
                                <p className="text-[7px] text-slate-400 mt-1">{new Date(app.appliedAt).toLocaleDateString()}</p>
                              </div>
                            );
                          })
                      }
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="p-8 pt-4 border-t border-slate-50 bg-white shrink-0 flex justify-end">
              <button 
                onClick={() => setSelectedMTI(null)} 
                className="bg-slate-900 text-white py-4 px-8 rounded-2xl font-bold text-sm shadow-xl active:scale-95 transition w-full md:w-auto"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Add College Modal */}
      {showAddCollege && (
        <div className="fixed inset-0 bg-black/70 z-[70] flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar animate-in zoom-in">
            <div className="text-center">
              <h3 className="text-xl font-bold text-slate-900">Add New Maritime Institute</h3>
              <p className="text-xs text-slate-500 mt-1">Enter institute details for registration</p>
            </div>
            <form onSubmit={handleAddCollege} className="space-y-4">
              <div className="space-y-3">
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 mb-2">
                  <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-2">Login Credentials</p>
                  <input required type="email" placeholder="MTI Email (for login)" className="w-full p-3 bg-white rounded-xl border-none ring-1 ring-blue-100 focus:ring-blue-500 transition text-sm mb-2" value={newCollege.email} onChange={e => setNewCollege({...newCollege, email: e.target.value})} />
                  <input required type="password" placeholder="MTI Password" className="w-full p-3 bg-white rounded-xl border-none ring-1 ring-blue-100 focus:ring-blue-500 transition text-sm" value={newCollege.password} onChange={e => setNewCollege({...newCollege, password: e.target.value})} />
                </div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Institute Details</p>
                <input required placeholder="Institute Name" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.instituteName} onChange={e => setNewCollege({...newCollege, instituteName: e.target.value})} />
                <input required placeholder="MTI Number" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.mtiNumber} onChange={e => setNewCollege({...newCollege, mtiNumber: e.target.value})} />
                <input required placeholder="Mobile Number" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.mobile} onChange={e => setNewCollege({...newCollege, mobile: e.target.value})} />
                <input required placeholder="Address" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.address} onChange={e => setNewCollege({...newCollege, address: e.target.value})} />
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder="City" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.city} onChange={e => setNewCollege({...newCollege, city: e.target.value})} />
                  <input required placeholder="State" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.state} onChange={e => setNewCollege({...newCollege, state: e.target.value})} />
                </div>
                <input required placeholder="PIN Code" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCollege.pin} onChange={e => setNewCollege({...newCollege, pin: e.target.value})} />
              </div>
              <div className="flex flex-col space-y-2 pt-2">
                <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Register Institute</button>
                <button type="button" onClick={() => setShowAddCollege(false)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Course Modal */}
      {showAddCourse && (
        <div className="fixed inset-0 bg-black/70 z-[70] flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar animate-in zoom-in">
            <div className="text-center">
              <h3 className="text-xl font-bold text-slate-900">Add New Course</h3>
              <p className="text-xs text-slate-500 mt-1">For {selectedMTI?.instituteName}</p>
            </div>
            <form onSubmit={handleAddCourse} className="space-y-4">
              <div className="space-y-3">
                <input required placeholder="Course Name" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCourse.courseName} onChange={e => setNewCourse({...newCourse, courseName: e.target.value})} />
                <div className="grid grid-cols-2 gap-3">
                  <select required className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCourse.duration} onChange={e => setNewCourse({...newCourse, duration: e.target.value})}>
                    <option value="">Duration</option>
                    <option value="1 Year">1 Year</option>
                    <option value="6 Months">6 Months</option>
                    <option value="4 Months">4 Months</option>
                    <option value="2 Months">2 Months</option>
                    <option value="1 Month">1 Month</option>
                    <option value="2 Weeks">2 Weeks</option>
                  </select>
                  <input required type="number" placeholder="Seats" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCourse.seatsAvailable || ''} onChange={e => setNewCourse({...newCourse, seatsAvailable: Number(e.target.value)})} />
                </div>
                <input required type="number" placeholder="Fee (₹)" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCourse.fee || ''} onChange={e => setNewCourse({...newCourse, fee: Number(e.target.value)})} />
                <input required placeholder="Eligibility" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCourse.eligibility} onChange={e => setNewCourse({...newCourse, eligibility: e.target.value})} />
                <input placeholder="Date of Commencement of Batch" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition" value={newCourse.commencementDate} onChange={e => setNewCourse({...newCourse, commencementDate: e.target.value})} />
                <textarea rows={2} placeholder="Course Description (Optional)" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition resize-none" value={newCourse.description} onChange={e => setNewCourse({...newCourse, description: e.target.value})} />
                <textarea rows={2} placeholder="Additional Details of Course (Optional)" className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition resize-none" value={newCourse.additionalDetails} onChange={e => setNewCourse({...newCourse, additionalDetails: e.target.value})} />
              </div>
              <div className="flex flex-col space-y-2 pt-2">
                <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Publish Course</button>
                <button type="button" onClick={() => setShowAddCourse(false)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Scroll to Top Button */}
      {showScrollTop && (
        <button 
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-24 right-6 bg-blue-600 text-white p-4 rounded-full shadow-2xl z-[60] animate-in fade-in zoom-in duration-300 hover:bg-blue-700 transition active:scale-90"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 10l7-7m0 0l7 7m-7-7v18" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default AdminDashboard;
