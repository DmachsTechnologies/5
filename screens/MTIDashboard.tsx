import React, { useState, useEffect } from 'react';
import { db } from '../db';
import { User, Course, Application, MTI, VerificationStatus, ApplicationStatus, MTIRequestType, MTIRequestStatus, Document, CourseQuery, Student, UserRole, Notification } from '../types';

interface Props { user: User; onLogout: () => void; }

const MTIDashboard: React.FC<Props> = ({ user, onLogout }) => {
  const [mti, setMti] = useState<MTI | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [queries, setQueries] = useState<CourseQuery[]>([]);
  const [activeView, setActiveView] = useState<'courses' | 'applications' | 'queries' | 'requests' | 'documents' | 'profile'>('courses');
  const [showCourseModal, setShowCourseModal] = useState<{show: boolean, editing: Course | null}>({show: false, editing: null});
  const [courseForm, setCourseForm] = useState({ name: '', fee: 0, seats: 20, duration: '1 Year', eligibility: '12th Pass', description: '', reason: '', commencementDate: '', additionalDetails: '' });
  const [requests, setRequests] = useState<any[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [profileForm, setProfileForm] = useState({ instituteName: '', address: '', city: '', state: '', pin: '', reason: '' });

  // Notifications State
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Student Detail State
  const [selectedStudent, setSelectedStudent] = useState<{user: User, student: Student} | null>(null);
  const [notifTarget, setNotifTarget] = useState<User | null>(null);
  const [notifForm, setNotifForm] = useState({ title: '', message: '' });
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const init = async () => {
      const allMtis = await db.getMTIs();
      const m = allMtis.find(item => item.userId === user.id);
      if (m) {
        setMti(m);
        setProfileForm({ instituteName: m.instituteName, address: m.address, city: m.city, state: m.state, pin: m.pin, reason: '' });
        refresh();
      }
    };
    init();

    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [user.id]);

  const refresh = async () => {
    const allMtis = await db.getMTIs();
    const currentMti = allMtis.find(item => item.userId === user.id);
    if(currentMti) {
      const allCourses = await db.getCourses();
      const allApps = await db.getApplications();
      const allRequests = await db.getMTIRequests(currentMti.id);
      const allDocs = await db.getDocuments();
      const allQueries = await db.getCourseQueries(currentMti.id);
      const allUsers = await db.getUsers();
      const allStudents = await db.getStudents();
      const allNotifs = await db.getNotifications(user.id);

      setCourses(allCourses.filter(c => c.mtiId === currentMti.id));
      setApplications(allApps.filter(a => a.mtiId === currentMti.id));
      setRequests(allRequests.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setDocuments(allDocs.filter(d => d.mtiId === currentMti.id));
      setQueries(allQueries.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setUsers(allUsers);
      setStudents(allStudents);
      setNotifications(allNotifs);
    }
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleUpdateUserStatus = async (userId: string, newStatus: 'active' | 'blocked') => {
    await db.updateUser(userId, { status: newStatus });
    showToast(`User status updated to ${newStatus}`);
    refresh();
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTarget) return;

    try {
      await db.addNotification(notifTarget.id, user.id, notifForm.title, notifForm.message);
      showToast(`Notification sent to ${notifTarget.name}`);
      setNotifTarget(null);
      setNotifForm({ title: '', message: '' });
    } catch (err) {
      showToast('Failed to send notification', 'error');
    }
  };

  const handleMarkAsRead = async (id: string) => {
    await db.markNotificationAsRead(id);
    refresh();
  };

  const handleOpenAdd = () => {
    setCourseForm({ name: '', fee: 0, seats: 20, duration: '1 Year', eligibility: '12th Pass', description: '', reason: '', commencementDate: '', additionalDetails: '' });
    setShowCourseModal({ show: true, editing: null });
  };

  const handleOpenEdit = (c: Course) => {
    setCourseForm({ name: c.courseName, fee: c.fee, seats: c.seatsAvailable, duration: c.duration, eligibility: c.eligibility, description: c.description || '', reason: '', commencementDate: c.commencementDate || '', additionalDetails: c.additionalDetails || '' });
    setShowCourseModal({ show: true, editing: c });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mti) return;

    if (showCourseModal.editing) {
      // Create Update Request
      await db.addMTIRequest({
        id: `req-${Date.now()}`,
        mtiId: mti.id,
        requestType: MTIRequestType.COURSE_UPDATE,
        targetId: showCourseModal.editing.id,
        payload: {
          courseName: courseForm.name,
          fee: Number(courseForm.fee),
          seatsAvailable: Number(courseForm.seats),
          duration: courseForm.duration,
          eligibility: courseForm.eligibility,
          description: courseForm.description,
          commencementDate: courseForm.commencementDate,
          additionalDetails: courseForm.additionalDetails
        },
        reason: courseForm.reason,
        status: MTIRequestStatus.PENDING,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      alert('Update request submitted for Admin approval.');
    } else {
      // Create Add Request
      await db.addMTIRequest({
        id: `req-${Date.now()}`,
        mtiId: mti.id,
        requestType: MTIRequestType.COURSE_ADD,
        targetId: null as any,
        payload: {
          id: `c-${Date.now()}`,
          mtiId: mti.id,
          courseName: courseForm.name,
          fee: Number(courseForm.fee),
          seatsAvailable: Number(courseForm.seats),
          duration: courseForm.duration,
          eligibility: courseForm.eligibility,
          description: courseForm.description,
          commencementDate: courseForm.commencementDate,
          additionalDetails: courseForm.additionalDetails
        },
        reason: courseForm.reason || "Adding new course to catalog",
        status: MTIRequestStatus.PENDING,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      alert('Request to add new course submitted.');
    }
    setShowCourseModal({ show: false, editing: null });
    refresh();
  };

  const handleRequestDelete = async (id: string) => {
    if (!mti) return;
    const reason = window.prompt('Please provide a reason for deletion request:');
    if (reason) {
      await db.addMTIRequest({
        id: `req-${Date.now()}`,
        mtiId: mti.id,
        requestType: MTIRequestType.COURSE_DELETE,
        targetId: id,
        payload: {},
        reason,
        status: MTIRequestStatus.PENDING,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      alert('Deletion request submitted to admin.');
      refresh();
    }
  };

  const handleProfileUpdateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mti) return;
    await db.addMTIRequest({
      id: `req-p-${Date.now()}`,
      mtiId: mti.id,
      requestType: MTIRequestType.PROFILE_UPDATE,
      targetId: mti.id,
      payload: {
        instituteName: profileForm.instituteName,
        address: profileForm.address,
        city: profileForm.city,
        state: profileForm.state,
        pin: profileForm.pin
      },
      reason: profileForm.reason,
      status: MTIRequestStatus.PENDING,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    alert('Profile update request submitted.');
    refresh();
  };

  const handleDocUpload = async (e: any) => {
    if (!mti) return;
    const type = window.prompt("Enter Document Type (e.g., DG Shipping Certificate):");
    if (type) {
      await db.addDocument({
        id: `doc-${Date.now()}`,
        mtiId: mti.id,
        documentType: type,
        fileUrl: 'https://example.com/new_doc.pdf',
        verified: false
      });
      refresh();
    }
  };

  const updateApp = async (id: string, status: ApplicationStatus) => {
    await db.updateApplicationStatus(id, status);
    refresh();
  };

  if (!mti) return <div className="p-8 text-center font-bold text-blue-900 animate-pulse">Initializing Portal...</div>;

  if (mti.verificationStatus !== VerificationStatus.APPROVED) {
    return (
      <div className="p-10 flex flex-col items-center justify-center min-h-screen text-center">
        <div className="w-20 h-20 bg-yellow-100 text-yellow-600 rounded-full flex items-center justify-center mb-6">
          <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Account Pending Verification</h2>
        <p className="text-slate-500 mb-8">Our administrators are currently reviewing your documents. You will be notified once access is granted.</p>
        <button onClick={onLogout} className="text-blue-900 font-bold underline">Log Out</button>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      {toast && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl text-white text-sm font-bold animate-in fade-in slide-in-from-top-4 duration-300 ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.message}
        </div>
      )}
      <div className="bg-blue-900 p-6 pt-10 text-white rounded-b-[2.5rem] shadow-xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight">{mti.instituteName}</h1>
            <p className="text-blue-300 text-[10px] uppercase tracking-widest font-bold">Maritime Institute Console</p>
          </div>
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => setShowNotifications(true)} 
              className="bg-white/10 p-2.5 rounded-xl transition hover:bg-white/20 relative"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
              {notifications.some(n => !n.read) && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-blue-900"></span>
              )}
            </button>
            <button onClick={onLogout} className="bg-white/10 p-2.5 rounded-xl transition hover:bg-white/20">
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
            </button>
          </div>
        </div>
        
        <div className="flex overflow-x-auto no-scrollbar gap-2 pb-2">
          <button onClick={() => setActiveView('courses')} className={`flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition ${activeView === 'courses' ? 'bg-white text-blue-900 shadow-md' : 'bg-blue-800 text-blue-200'}`}>Course List</button>
          <button onClick={() => setActiveView('applications')} className={`flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition relative ${activeView === 'applications' ? 'bg-white text-blue-900 shadow-md' : 'bg-blue-800 text-blue-200'}`}>
            Admissions
            {applications.some(a => a.status === 'pending') && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-blue-900"></span>
            )}
          </button>
          <button onClick={() => setActiveView('queries')} className={`flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition relative ${activeView === 'queries' ? 'bg-white text-blue-900 shadow-md' : 'bg-blue-800 text-blue-200'}`}>
            Inquiries ({queries.length})
            {queries.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-blue-400 rounded-full border-2 border-blue-900"></span>
            )}
          </button>
          <button onClick={() => setActiveView('requests')} className={`flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition ${activeView === 'requests' ? 'bg-white text-blue-900 shadow-md' : 'bg-blue-800 text-blue-200'}`}>Request Log</button>
          <button onClick={() => setActiveView('documents')} className={`flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition ${activeView === 'documents' ? 'bg-white text-blue-900 shadow-md' : 'bg-blue-800 text-blue-200'}`}>KYC Vault</button>
          <button onClick={() => setActiveView('profile')} className={`flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition ${activeView === 'profile' ? 'bg-white text-blue-900 shadow-md' : 'bg-blue-800 text-blue-200'}`}>Settings</button>
        </div>
      </div>

      <div className="p-4 mt-2">
        {activeView === 'courses' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="flex justify-between items-center px-1">
              <h3 className="font-bold text-slate-800">Managed Course Catalog</h3>
              <button onClick={handleOpenAdd} className="bg-blue-900 text-white text-[10px] font-bold px-4 py-2 rounded-xl shadow-lg active:scale-95 transition uppercase tracking-widest">+ Request Add</button>
            </div>
            {courses.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-2xl border border-dashed border-slate-200">No courses in catalog</p> : 
              courses.map(c => (
                <div key={c.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex justify-between items-center group transition hover:border-blue-100">
                  <div>
                    <h4 className="font-bold text-slate-900">{c.courseName}</h4>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">₹{c.fee.toLocaleString()} • {c.seatsAvailable} Seats • {c.duration}</p>
                    <p className="text-[10px] text-slate-400 mt-2 line-clamp-1 italic">{c.description || 'No description available'}</p>
                  </div>
                  <div className="flex space-x-1">
                    <button title="Request Edit" onClick={() => handleOpenEdit(c)} className="text-blue-600 p-3 bg-blue-50 rounded-2xl active:scale-90 transition hover:bg-blue-100"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg></button>
                    <button title="Request Delete" onClick={() => handleRequestDelete(c.id)} className="text-red-400 p-3 bg-red-50 rounded-2xl active:scale-90 transition hover:bg-red-100"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
                  </div>
                </div>
              ))
            }
          </div>
        )}

        {activeView === 'applications' && (
          <div className="space-y-4 animate-in slide-in-from-right duration-300">
             <h3 className="font-bold px-1 text-slate-800">Student Admissions</h3>
             {applications.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-3xl border border-dashed border-slate-200">No applications received yet</p> : 
               applications.sort((a,b) => b.status === 'pending' ? 1 : -1).map(app => {
                 const studentUser = users.find(u => u.id === (app.studentId.startsWith('s-') ? app.studentId.slice(2) : app.studentId));
                 const studentData = students.find(s => s.userId === studentUser?.id);
                 const course = courses.find(c => c.id === app.courseId);
                 return (
                    <div key={app.id} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center">
                          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-bold mr-4 border-2 border-white shadow-sm overflow-hidden">
                            {studentData?.profileData?.profileImage ? (
                              <img src={studentData.profileData.profileImage} className="w-full h-full object-cover" alt="" />
                            ) : (
                              studentUser?.name[0] || '?'
                            )}
                          </div>
                          <div>
                            <button 
                              onClick={() => studentUser && studentData && setSelectedStudent({user: studentUser, student: studentData})}
                              className="font-bold text-slate-900 text-lg hover:text-blue-600 transition text-left"
                            >
                              {studentUser?.name || 'Unknown Student'}
                            </button>
                            <p className="text-xs text-blue-600 font-bold uppercase tracking-widest mt-0.5">{course?.courseName}</p>
                            <div className="flex items-center mt-1 space-x-2">
                              <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full uppercase ${studentUser?.status === 'active' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                                {studentUser?.status}
                              </span>
                              <p className="text-[10px] text-slate-400 font-medium uppercase">APPLIED: {new Date(app.appliedAt).toLocaleDateString()}</p>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-tighter ${app.status === 'accepted' ? 'bg-green-100 text-green-700' : app.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                            {app.status}
                          </span>
                          <button 
                            onClick={() => studentUser && setNotifTarget(studentUser)}
                            className="bg-blue-50 text-blue-600 p-2 rounded-xl hover:bg-blue-100 transition"
                            title="Send Message"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg>
                          </button>
                        </div>
                      </div>
                      {app.status === 'pending' && (
                        <div className="flex gap-3 mt-6">
                          <button onClick={() => updateApp(app.id, ApplicationStatus.ACCEPTED)} className="flex-1 bg-green-600 text-white text-xs font-bold py-4 rounded-2xl shadow-xl shadow-green-50 active:scale-95 transition">Approve admission</button>
                          <button onClick={() => updateApp(app.id, ApplicationStatus.REJECTED)} className="flex-1 bg-red-50 text-red-600 text-xs font-bold py-4 rounded-2xl active:scale-95 transition">Reject student</button>
                        </div>
                      )}
                      {app.paymentStatus === 'paid' && (
                        <div className="mt-4 pt-4 border-t border-slate-50 flex items-center text-green-600 font-bold text-xs uppercase tracking-widest">
                          <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                          Admission Fee Confirmed
                        </div>
                      )}
                    </div>
                 );
               })
             }
          </div>
        )}

        {/* Updated Inquiries view for "complete details" */}
        {activeView === 'queries' && (
          <div className="space-y-4 animate-in slide-in-from-right duration-300">
             <h3 className="font-bold px-1 text-slate-800">Student Inquiries</h3>
             {queries.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-3xl border border-dashed border-slate-200">No inquiries found</p> : 
               queries.map(q => {
                 const studentUser = users.find(u => u.id === (q.studentId.startsWith('s-') ? q.studentId.slice(2) : q.studentId));
                 const course = courses.find(c => c.id === q.courseId);
                 return (
                    <div key={q.id} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 transition hover:shadow-md">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center">
                          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-bold mr-3 border-2 border-white shadow-sm">
                             {studentUser?.name[0] || '?'}
                          </div>
                          <div>
                             <h4 className="font-bold text-slate-900">{studentUser?.name || 'Prospective Student'}</h4>
                             <p className="text-[10px] text-blue-600 font-bold uppercase tracking-widest">{course?.courseName}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[9px] text-slate-400 font-bold uppercase">{new Date(q.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                         <p className="text-[10px] font-bold text-slate-400 uppercase mb-2 tracking-widest">Inquiry Message</p>
                         <p className="text-xs text-slate-700 leading-relaxed italic">"{q.message}"</p>
                      </div>
                      
                      <div className="mt-4 pt-4 border-t border-slate-50 grid grid-cols-2 gap-3">
                         <div className="bg-slate-50/50 p-2 rounded-xl">
                            <p className="text-[8px] text-slate-400 uppercase font-bold">Student Email</p>
                            <p className="text-[10px] font-bold text-slate-700 truncate">{studentUser?.email}</p>
                         </div>
                         <div className="bg-slate-50/50 p-2 rounded-xl">
                            <p className="text-[8px] text-slate-400 uppercase font-bold">Student Mobile</p>
                            <p className="text-[10px] font-bold text-slate-700">{studentUser?.mobile || 'N/A'}</p>
                         </div>
                      </div>

                      <div className="mt-4 flex justify-end">
                         <button 
                          onClick={() => {
                            const subject = encodeURIComponent(`Re: Inquiry for ${course?.courseName}`);
                            const bodyTemplate = encodeURIComponent(`Hi ${studentUser?.name},\n\nWe received your inquiry regarding the ${course?.courseName} course: "${q.message}"\n\n[Your Response Here]`);
                            window.location.href = `mailto:${studentUser?.email}?subject=${subject}&body=${bodyTemplate}`;
                          }}
                          className="w-full text-[10px] font-bold text-white bg-blue-900 py-3 rounded-2xl uppercase tracking-widest shadow-lg shadow-blue-100 active:scale-95 transition"
                         >
                           Reply to Student
                         </button>
                      </div>
                    </div>
                 );
               })
             }
          </div>
        )}

        {activeView === 'requests' && (
          <div className="space-y-4 animate-in slide-in-from-right duration-300">
            <h3 className="font-bold px-1 text-slate-800">Approval Request History</h3>
            {requests.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-3xl border border-dashed border-slate-200">No requests submitted yet</p> : 
              requests.map(req => (
                <div key={req.id} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{req.requestType.replace('_', ' ')}</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-widest">LOG ID: {req.id}</p>
                    </div>
                    <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-tighter shadow-sm ${req.status === MTIRequestStatus.APPROVED ? 'bg-green-100 text-green-700' : req.status === MTIRequestStatus.REJECTED ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                      {req.status}
                    </span>
                  </div>
                  <div className="mt-5 space-y-3">
                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-2xl italic border border-slate-100 leading-relaxed">Reason: {req.reason}</p>
                    {req.adminRemark && (
                      <div className="text-xs text-blue-700 font-bold bg-blue-50 p-3 rounded-2xl border border-blue-100 flex items-start">
                        <svg className="w-4 h-4 mr-2 mt-0.5 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        Admin Decision: {req.adminRemark}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 text-right font-medium">{new Date(req.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              ))
            }
          </div>
        )}

        {activeView === 'documents' && (
          <div className="space-y-4 animate-in slide-in-from-right duration-300">
            <div className="flex justify-between items-center px-1">
              <h3 className="font-bold text-slate-800">Compliance & License Vault</h3>
              <button onClick={handleDocUpload} className="bg-blue-900 text-white text-[10px] font-bold px-4 py-2 rounded-xl shadow-lg active:scale-95 transition uppercase tracking-widest">+ Add Document</button>
            </div>
            {documents.length === 0 ? <p className="text-center text-slate-400 py-10 bg-white rounded-3xl border border-dashed border-slate-200">No documents uploaded yet</p> : 
              documents.map(doc => (
                <div key={doc.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex justify-between items-center group transition hover:border-blue-100">
                   <div className="flex items-center">
                     <div className="w-12 h-12 bg-blue-50 text-blue-900 rounded-2xl flex items-center justify-center mr-4 shadow-inner">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>
                     </div>
                     <div>
                       <h4 className="font-bold text-slate-900 text-sm leading-tight">{doc.documentType}</h4>
                       <p className={`text-[10px] font-bold uppercase mt-1 tracking-widest ${doc.verified ? 'text-green-600' : 'text-orange-500'}`}>{doc.verified ? 'System Verified ✓' : 'Under Review'}</p>
                     </div>
                   </div>
                   <button className="text-blue-900 text-[10px] font-bold uppercase bg-blue-50 px-4 py-2 rounded-xl transition hover:bg-blue-100">View File</button>
                </div>
              ))
            }
          </div>
        )}

        {activeView === 'profile' && (
           <form onSubmit={handleProfileUpdateRequest} className="bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-6 animate-in fade-in duration-300">
              <div className="text-center">
                 <h3 className="font-extrabold text-xl text-slate-800">Institute Profile</h3>
                 <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Updates require Admin approval</p>
              </div>
              
              <div className="space-y-4">
                 <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Institute Name</label>
                    <input required className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm text-slate-900 transition mt-1" value={profileForm.instituteName} onChange={e => setProfileForm({...profileForm, instituteName: e.target.value})} />
                 </div>
                 <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Official Campus Address</label>
                    <textarea required rows={3} className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm text-slate-900 transition resize-none mt-1" value={profileForm.address} onChange={e => setProfileForm({...profileForm, address: e.target.value})} />
                 </div>
                 <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">City</label>
                        <input required className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm text-slate-900 transition mt-1" value={profileForm.city} onChange={e => setProfileForm({...profileForm, city: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">State</label>
                        <input required className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm text-slate-900 transition mt-1" value={profileForm.state} onChange={e => setProfileForm({...profileForm, state: e.target.value})} />
                    </div>
                 </div>
                 <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">PIN Code</label>
                    <input required className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm text-slate-900 transition mt-1" value={profileForm.pin} onChange={e => setProfileForm({...profileForm, pin: e.target.value})} />
                 </div>
                 <div className="pt-2">
                    <label className="text-[10px] font-bold text-blue-600 uppercase ml-1 tracking-widest">Reason for Update (Mandatory)</label>
                    <textarea required placeholder="Briefly explain the necessity of this profile change..." rows={2} className="w-full p-4 bg-blue-50/50 rounded-2xl ring-1 ring-blue-100 outline-none focus:ring-blue-500 font-bold text-sm text-blue-900 transition mt-1" value={profileForm.reason} onChange={e => setProfileForm({...profileForm, reason: e.target.value})} />
                 </div>
              </div>
              <button type="submit" className="w-full bg-blue-900 text-white font-bold py-5 rounded-[2rem] shadow-2xl shadow-blue-100 active:scale-95 transition">Request Profile Change</button>
           </form>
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
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Student Status</h4>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-600 font-bold uppercase">Account Status</span>
                  <button 
                    onClick={() => handleUpdateUserStatus(selectedStudent.user.id, selectedStudent.user.status === 'active' ? 'blocked' : 'active')}
                    className={`text-[10px] font-bold px-4 py-1.5 rounded-lg transition ${selectedStudent.user.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}
                  >
                    {selectedStudent.user.status === 'active' ? 'Block Account' : 'Unblock Account'}
                  </button>
                </div>
              </div>

              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Documents</h4>
                <div className="grid grid-cols-1 gap-2">
                  {selectedStudent.student.profileData?.documents ? Object.entries(selectedStudent.student.profileData.documents).map(([key, val]) => (
                    <div key={key} className="flex justify-between items-center bg-white p-2 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-700 uppercase">{key}</span>
                      <a href={val as string} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 font-bold">View File</a>
                    </div>
                  )) : <p className="text-[10px] text-slate-400">No documents uploaded</p>}
                </div>
              </div>
            </div>

            <button 
              onClick={() => setSelectedStudent(null)} 
              className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Individual Notification Modal */}
      {notifTarget && (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in duration-300">
           <form onSubmit={handleSendNotification} className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-4 shadow-2xl animate-in zoom-in duration-300">
              <div className="text-center">
                 <h3 className="text-xl font-bold text-slate-900">Send Message to Student</h3>
                 <p className="text-xs text-slate-500 mt-1">Recipient: <span className="font-bold text-blue-900 uppercase">{notifTarget.name}</span></p>
              </div>

              <div className="space-y-3">
                 <input 
                  required
                  placeholder="Subject" 
                  className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition"
                  value={notifForm.title}
                  onChange={e => setNotifForm({...notifForm, title: e.target.value})}
                 />
                 <textarea 
                  required
                  rows={4}
                  placeholder="Enter message for student inbox..." 
                  className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-100 focus:ring-blue-500 transition resize-none"
                  value={notifForm.message}
                  onChange={e => setNotifForm({...notifForm, message: e.target.value})}
                 />
              </div>

              <div className="flex flex-col space-y-2 pt-2">
                 <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Send Message</button>
                 <button type="button" onClick={() => setNotifTarget(null)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase">Cancel</button>
              </div>
           </form>
        </div>
      )}

      {/* Notifications Drawer */}
      {showNotifications && (
        <div className="fixed inset-0 bg-black/60 z-[70] flex items-end animate-in fade-in duration-300">
          <div className="bg-white w-full rounded-t-[2.5rem] p-8 max-h-[80vh] flex flex-col animate-in slide-in-from-bottom duration-300">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-900">Notifications</h3>
              <button 
                onClick={() => setShowNotifications(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar pb-6">
              {notifications.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
                  </div>
                  <p className="text-slate-400 text-sm">No notifications yet</p>
                </div>
              ) : (
                notifications.map(n => (
                  <div 
                    key={n.id} 
                    className={`p-4 rounded-2xl border transition ${n.read ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-blue-50 border-blue-100 shadow-sm'}`}
                    onClick={() => !n.read && handleMarkAsRead(n.id)}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <h4 className={`text-sm font-bold ${n.read ? 'text-slate-700' : 'text-blue-900'}`}>{n.title}</h4>
                      <span className="text-[8px] text-slate-400 font-bold uppercase">{new Date(n.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                    {!n.read && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleMarkAsRead(n.id); }}
                        className="text-[10px] text-blue-600 font-bold uppercase mt-2"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <button 
              onClick={() => setShowNotifications(false)}
              className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition mt-4"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {showCourseModal.show && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in duration-300">
          <form onSubmit={handleSaveCourse} className="bg-white w-full max-sm rounded-[3rem] p-8 space-y-4 shadow-2xl overflow-y-auto max-h-[92vh] no-scrollbar animate-in zoom-in duration-300">
            <div className="text-center">
               <h3 className="text-xl font-bold text-slate-900">{showCourseModal.editing ? 'Propose Course Update' : 'New Course Approval'}</h3>
               <p className="text-[10px] text-slate-400 italic mt-1 font-bold tracking-tight uppercase">Requires verification by NavEd Admin</p>
            </div>
            
            <div className="space-y-4 pt-2">
               <div>
                 <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Course Title</label>
                 <input required placeholder="e.g. DNS, GP Rating" className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition mt-1" value={courseForm.name} onChange={e => setCourseForm({...courseForm, name: e.target.value})} />
               </div>
               <div>
                 <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Tuition Fee (₹)</label>
                 <input required placeholder="Amount in INR" type="number" className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition mt-1" value={courseForm.fee} onChange={e => setCourseForm({...courseForm, fee: Number(e.target.value)})} />
               </div>
               <div className="grid grid-cols-2 gap-3">
                 <div>
                   <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Duration</label>
                   <input required placeholder="e.g. 1 Year" className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition mt-1" value={courseForm.duration} onChange={e => setCourseForm({...courseForm, duration: e.target.value})} />
                 </div>
                 <div>
                   <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Intake Capacity</label>
                   <input required placeholder="Total Seats" type="number" className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition mt-1" value={courseForm.seats} onChange={e => setCourseForm({...courseForm, seats: Number(e.target.value)})} />
                 </div>
               </div>
               <div>
                 <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Eligibility Criteria</label>
                 <input required placeholder="e.g. 10+2 with PCM 60%" className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition mt-1" value={courseForm.eligibility} onChange={e => setCourseForm({...courseForm, eligibility: e.target.value})} />
               </div>
               <div>
                 <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Date of Commencement of Batch</label>
                 <input placeholder="e.g. 1st April, 15th May" className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition mt-1" value={courseForm.commencementDate} onChange={e => setCourseForm({...courseForm, commencementDate: e.target.value})} />
               </div>
               <div>
                 <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Course description (Optional)</label>
                 <textarea rows={2} placeholder="Key features of the course..." className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition resize-none mt-1" value={courseForm.description} onChange={e => setCourseForm({...courseForm, description: e.target.value})} />
               </div>
               <div>
                 <label className="text-[10px] font-bold text-slate-400 uppercase ml-1 tracking-widest">Additional Details of Course (Optional)</label>
                 <textarea rows={2} placeholder="Any other relevant details..." className="w-full p-4 bg-slate-50 rounded-2xl ring-1 ring-slate-100 outline-none focus:ring-blue-500 font-bold text-sm transition resize-none mt-1" value={courseForm.additionalDetails} onChange={e => setCourseForm({...courseForm, additionalDetails: e.target.value})} />
               </div>
               <div>
                 <label className="text-[10px] font-bold text-blue-600 uppercase ml-1 tracking-widest">Justification for change</label>
                 <textarea required rows={2} placeholder="Why should this be added/updated?" className="w-full p-4 bg-blue-50/50 rounded-2xl ring-1 ring-blue-100 outline-none focus:ring-blue-500 font-bold text-sm text-blue-900 transition resize-none mt-1" value={courseForm.reason} onChange={e => setCourseForm({...courseForm, reason: e.target.value})} />
               </div>
            </div>

            <button type="submit" className="w-full bg-blue-900 text-white font-bold py-5 rounded-[2rem] shadow-2xl shadow-blue-100 active:scale-95 transition mt-6">
              Submit Approval Request
            </button>
            <button type="button" onClick={() => setShowCourseModal({show: false, editing: null})} className="w-full text-slate-400 text-[10px] font-bold py-2 uppercase tracking-widest">Discard & Close</button>
          </form>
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

export default MTIDashboard;