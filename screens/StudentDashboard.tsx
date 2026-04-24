import React, { useState, useEffect, useRef } from 'react';
import { db } from '../db';
import { User, Course, Application, MTI, VerificationStatus, ApplicationStatus, PaymentStatus, Notification, Student, CourseQuery } from '../types';

interface Props { 
  user: User; 
  onLogout: () => void; 
  onUpdateUser: (updatedUser: User) => void;
}

const StudentDashboard: React.FC<Props> = ({ user, onLogout, onUpdateUser }) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'applications' | 'profile' | 'wishlist'>('browse');
  const [discoverMode, setDiscoverMode] = useState<'courses' | 'mtis' | 'finder' | 'mti-finder'>('courses');
  const [search, setSearch] = useState('');
  const [mtiSearch, setMtiSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | 'none'>('none');
  const [courses, setCourses] = useState<Course[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [mtis, setMtis] = useState<MTI[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [student, setStudent] = useState<Student | null>(null);
  const [showPayment, setShowPayment] = useState<Application | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  
  // Course Finder state
  const [selectedCourseFinderName, setSelectedCourseFinderName] = useState('');
  const [courseFinderResults, setCourseFinderResults] = useState<{course: Course, mti: MTI}[]>([]);

  // MTI Finder state
  const [selectedMTIFinderId, setSelectedMTIFinderId] = useState('');
  const [mtiFinderResults, setMtiFinderResults] = useState<Course[]>([]);
  
  // Modal states
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedMTI, setSelectedMTI] = useState<MTI | null>(null);
  const [isLeavingQuery, setIsLeavingQuery] = useState(false);
  const [queryMessage, setQueryMessage] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState({ 
    name: '', 
    email: '', 
    mobile: '', 
    address: '', 
    dob: '', 
    education: '',
    profileImage: '' 
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ old: '', name: '', confirm: '' }); // Preserving existing state structure
  const [showSupport, setShowSupport] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollStats, setScrollStats] = useState({ top: 0, height: 0, client: 0 });
  const [isDraggingScrollbar, setIsDraggingScrollbar] = useState(false);

  // File Upload Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollbarTrackRef = useRef<HTMLDivElement>(null);
  const [uploadSlot, setUploadSlot] = useState<'doc1' | 'doc2' | 'doc3' | 'profileImage' | null>(null);

  useEffect(() => {
    const init = async () => {
      const allStudents = await db.getStudents();
      const s = allStudents.find(st => st.userId === user.id);
      if (s) {
        setStudent(s);
        setWishlistIds(s.wishlist);
        setEditForm({
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          address: s.profileData?.address || '',
          dob: s.profileData?.dob || '',
          education: s.profileData?.education || '',
          profileImage: s.profileData?.profileImage || ''
        });
      }
      await refreshData();
    };
    init();

    const pollInterval = setInterval(() => {
      refreshData();
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [user.id, user.name, user.email, user.mobile]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      setScrollStats({
        top: container.scrollTop,
        height: container.scrollHeight,
        client: container.clientHeight
      });
      if (container.scrollTop > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  // Floating scrollbar drag logic
  useEffect(() => {
    if (!isDraggingScrollbar) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!scrollbarTrackRef.current || !scrollContainerRef.current) return;
      const trackRect = scrollbarTrackRef.current.getBoundingClientRect();
      const relativeY = e.clientY - trackRect.top;
      const percentage = Math.max(0, Math.min(1, relativeY / trackRect.height));
      const scrollHeight = scrollContainerRef.current.scrollHeight - scrollContainerRef.current.clientHeight;
      scrollContainerRef.current.scrollTop = percentage * scrollHeight;
    };

    const handleMouseUp = () => setIsDraggingScrollbar(false);

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingScrollbar]);

  const refreshData = async () => {
    const allCourses = await db.getCourses();
    const allMtis = await db.getMTIs();
    const activeMtis = allMtis.filter(m => m.verificationStatus === VerificationStatus.APPROVED && m.status !== 'hidden');
    const activeMtiIds = activeMtis.map(m => m.id);
    
    setMtis(allMtis);
    setCourses(allCourses.filter(c => activeMtiIds.includes(c.mtiId) && c.status !== 'hidden'));
    const allApps = await db.getApplications();
    setApplications(allApps.filter(a => a.studentId === student?.id || a.studentId === `s-${user.id}`));
    const myNotifs = await db.getNotifications(user.id);
    setNotifications(myNotifs.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  };

  const handleApply = async (course: Course) => {
    const exists = applications.find(a => a.courseId === course.id);
    if (exists) { alert('Already applied for this course!'); return; }
    const newApp: Application = {
      id: `app-${Date.now()}`,
      studentId: student?.id || `s-${user.id}`,
      courseId: course.id,
      mtiId: course.mtiId,
      status: ApplicationStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
      appliedAt: new Date().toISOString()
    };
    await db.addApplication(newApp);
    await db.addNotification(user.id, 'System', 'Application Sent', `Applied for ${course.courseName} at ${mtis.find(m => m.id === course.mtiId)?.instituteName}`);
    
    // Notify MTI Admin
    const mti = mtis.find(m => m.id === course.mtiId);
    if (mti) {
      await db.addNotification(
        mti.userId,
        user.id,
        'New Admission Application',
        `${user.name} has applied for ${course.courseName}.`
      );
    }

    // Notify System Admins
    try {
      const allUsers = await db.getUsers();
      const admins = allUsers.filter(u => u.role === 'admin');
      for (const admin of admins) {
        await db.addNotification(
          admin.id,
          user.id,
          'New Admission Application',
          `${user.name} has applied for ${course.courseName} at ${mti?.instituteName}.`
        );
      }
    } catch (err) {
      console.error("Failed to notify admins:", err);
    }

    alert('Application submitted successfully!');
    await refreshData();
  };

  const handleWishlist = async (cid: string) => {
    await db.updateWishlist(student?.id || `s-${user.id}`, cid);
    const allStudents = await db.getStudents();
    const updated = allStudents.find(s => s.id === (student?.id || `s-${user.id}`))?.wishlist || [];
    setWishlistIds(updated);
  };

  const handleSendQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !queryMessage.trim()) return;

    const newQuery: CourseQuery = {
      id: `q-${Date.now()}`,
      courseId: selectedCourse.id,
      mtiId: selectedCourse.mtiId,
      studentId: student?.id || `s-${user.id}`,
      message: queryMessage,
      createdAt: new Date().toISOString()
    };

    await db.addCourseQuery(newQuery);

    // Notify MTI Admin
    const mti = mtis.find(m => m.id === selectedCourse.mtiId);
    if (mti) {
      await db.addNotification(
        mti.userId, 
        user.id, 
        'New Course Inquiry', 
        `A student has left a query for ${selectedCourse.courseName}: "${queryMessage.substring(0, 30)}..."`
      );
    }

    alert('Your query has been sent to the MTI. They will respond shortly.');
    setQueryMessage('');
    setIsLeavingQuery(false);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.updateUser(user.id, { 
      name: editForm.name, 
      email: editForm.email, 
      mobile: editForm.mobile 
    });
    await db.updateStudentProfile(student?.id || '', { 
      address: editForm.address, 
      dob: editForm.dob, 
      education: editForm.education,
      profileImage: editForm.profileImage 
    });
    const updatedUser: User = { 
      ...user, 
      name: editForm.name, 
      email: editForm.email, 
      mobile: editForm.mobile 
    };
    onUpdateUser(updatedUser);
    const allStudents = await db.getStudents();
    const updatedStudent = allStudents.find(s => s.id === student?.id);
    if (updatedStudent) setStudent(updatedStudent);
    setIsEditingProfile(false);
    alert('Full profile saved to database successfully!');
  };

  const triggerFilePicker = (slot: 'doc1' | 'doc2' | 'doc3' | 'profileImage') => {
    setUploadSlot(slot);
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; 
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadSlot) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Data = event.target?.result as string;
      if (uploadSlot === 'profileImage') {
        if (isEditingProfile) {
          setEditForm(prev => ({ ...prev, profileImage: base64Data }));
        } else {
          db.updateStudentProfile(student?.id || '', { profileImage: base64Data }).then(async () => {
            const allStudents = await db.getStudents();
            const updatedStudent = allStudents.find(s => s.id === student?.id);
            if (updatedStudent) setStudent(updatedStudent);
            alert('Profile picture updated!');
          });
        }
      } else {
        const currentDocs = student?.profileData.documents || {};
        const updatedDocs = { ...currentDocs, [uploadSlot]: base64Data };
        db.updateStudentProfile(student?.id || '', { documents: updatedDocs }).then(async () => {
          const allStudents = await db.getStudents();
          const updatedStudent = allStudents.find(s => s.id === student?.id);
          if (updatedStudent) setStudent(updatedStudent);
          alert('Document saved to wallet!');
        });
      }
      setUploadSlot(null);
    };
    reader.readAsDataURL(file);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    alert('Password change is currently disabled in this portal. Please contact support.');
    setIsChangingPassword(false);
  };

  const filteredCourses = courses
    .filter(c => c.courseName.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortOrder === 'asc') return a.courseName.localeCompare(b.courseName);
      if (sortOrder === 'desc') return b.courseName.localeCompare(a.courseName);
      return 0;
    });

  const filteredMTIs = mtis.filter(m => 
    m.verificationStatus === VerificationStatus.APPROVED && 
    m.status !== 'hidden' &&
    m.instituteName.toLowerCase().includes(mtiSearch.toLowerCase()) &&
    (m.city.toLowerCase().includes(locationFilter.toLowerCase()) || m.state.toLowerCase().includes(locationFilter.toLowerCase()))
  );

  const wishlistCourses = courses.filter(c => wishlistIds.includes(c.id));

  return (
    <div className="flex flex-col h-screen bg-slate-50 student-portal">
      <input 
        type="file" 
        ref={fileInputRef} 
        style={{ display: 'none' }} 
        accept=".pdf, .jpg, .jpeg, .png"
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="bg-blue-900 px-5 pt-8 pb-4 text-white rounded-b-[2.5rem] shadow-xl z-20">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/10">
              <span className="text-lg font-bold">N</span>
            </div>
            <div>
              <p className="text-blue-200 text-[9px] uppercase font-bold tracking-[0.2em] leading-none mb-1">Student Portal</p>
              <h1 className="text-base font-bold truncate max-w-[150px] leading-tight">{user.name}</h1>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button onClick={() => setShowNotifications(true)} className="bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors relative group">
               <svg className="w-5 h-5 text-blue-100" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
               {notifications.some(n => !n.read) && <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-blue-900 group-hover:scale-110 transition-transform"></span>}
            </button>
            <button onClick={onLogout} className="bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors">
               <svg className="w-5 h-5 text-blue-100" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
            </button>
          </div>
        </div>
        {(activeTab === 'browse' || activeTab === 'wishlist') && (
          <div className="mt-1 space-y-2">
            {activeTab === 'browse' && (
              <div className="grid grid-cols-2 gap-2 max-w-2xl mx-auto">
                <div className="bg-white/10 p-2 rounded-xl border border-white/5 backdrop-blur-md">
                  <p className="text-[8px] font-bold text-blue-200 uppercase tracking-widest ml-1 mb-1">Course Finder</p>
                  <div className="relative">
                    <select 
                      className="w-full bg-transparent border-none py-1 px-1 text-[11px] text-white font-medium outline-none cursor-pointer appearance-none pr-6"
                      value={selectedCourseFinderName}
                      onChange={(e) => {
                        const name = e.target.value;
                        setSelectedCourseFinderName(name);
                        setSelectedMTIFinderId('');
                        if (name) {
                          const results = courses
                            .filter(c => c.courseName === name)
                            .map(c => ({
                              course: c,
                              mti: mtis.find(m => m.id === c.mtiId)!
                            }))
                            .filter(r => r.mti);
                          setCourseFinderResults(results);
                          setDiscoverMode('finder');
                        } else {
                          setCourseFinderResults([]);
                          setDiscoverMode('courses');
                        }
                      }}
                    >
                      <option value="" className="text-slate-900">Any Course</option>
                      {Array.from(new Set(courses.map(c => c.courseName)))
                        .sort((a, b) => (a as string).localeCompare(b as string))
                        .map(name => (
                          <option key={name as string} value={name as string} className="text-slate-900">{name as string}</option>
                        ))
                      }
                    </select>
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"/></svg>
                    </div>
                  </div>
                </div>

                <div className="bg-white/10 p-2 rounded-xl border border-white/5 backdrop-blur-md">
                  <p className="text-[8px] font-bold text-blue-200 uppercase tracking-widest ml-1 mb-1">College Finder</p>
                  <div className="relative">
                    <select 
                      className="w-full bg-transparent border-none py-1 px-1 text-[11px] text-white font-medium outline-none cursor-pointer appearance-none pr-6"
                      value={selectedMTIFinderId}
                      onChange={(e) => {
                        const mtiId = e.target.value;
                        setSelectedMTIFinderId(mtiId);
                        setSelectedCourseFinderName('');
                        if (mtiId) {
                          const results = courses.filter(c => c.mtiId === mtiId);
                          setMtiFinderResults(results);
                          setDiscoverMode('mti-finder');
                        } else {
                          setMtiFinderResults([]);
                          setDiscoverMode('courses');
                        }
                      }}
                    >
                      <option value="" className="text-slate-900">Any College</option>
                      {mtis
                        .filter(m => m.verificationStatus === VerificationStatus.APPROVED && m.status !== 'hidden')
                        .sort((a, b) => a.instituteName.localeCompare(b.instituteName))
                        .map(mti => (
                          <option key={mti.id} value={mti.id} className="text-slate-900">{mti.instituteName}</option>
                        ))
                      }
                    </select>
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"/></svg>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center space-x-2 max-w-2xl mx-auto">
              <div className="flex-1 relative group">
                <input 
                  placeholder={
                    activeTab === 'wishlist' ? "Search favorites..." : 
                    discoverMode === 'courses' ? "Search courses..." : "Search institutes..."
                  } 
                  className="w-full bg-white/10 border border-white/5 rounded-xl py-2 px-9 text-[13px] text-white placeholder-blue-100/30 outline-none focus:bg-white/20 transition-all"
                  value={discoverMode === 'courses' ? search : mtiSearch}
                  onChange={(e) => discoverMode === 'courses' ? setSearch(e.target.value) : setMtiSearch(e.target.value)}
                />
                <svg className="w-4 h-4 absolute left-3 top-2.5 text-blue-200/40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>

              {activeTab === 'browse' && (
                <div className="flex bg-white/10 p-1 rounded-xl h-[38px] border border-white/5 backdrop-blur-sm shrink-0">
                  <button 
                    onClick={() => { setDiscoverMode('courses'); setSelectedCourseFinderName(''); setCourseFinderResults([]); setSelectedMTIFinderId(''); setMtiFinderResults([]); }}
                    className={`px-3 text-[9px] font-bold rounded-lg transition-all ${discoverMode === 'courses' ? 'bg-white text-blue-900 shadow-md' : 'text-blue-100'}`}
                  >
                    COURSES
                  </button>
                  <button 
                    onClick={() => { setDiscoverMode('mtis'); setSelectedCourseFinderName(''); setCourseFinderResults([]); setSelectedMTIFinderId(''); setMtiFinderResults([]); }}
                    className={`px-3 text-[9px] font-bold rounded-lg transition-all ${discoverMode === 'mtis' ? 'bg-white text-blue-900 shadow-md' : 'text-blue-100'}`}
                  >
                    COLLEGES
                  </button>
                </div>
              )}
            </div>

            {activeTab === 'browse' && discoverMode === 'courses' && (
              <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar pb-1">
                <button 
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'none' : 'asc')}
                  className={`flex-none px-3 py-1.5 rounded-lg text-[10px] font-bold border transition ${sortOrder === 'asc' ? 'bg-white text-blue-900 border-white' : 'bg-transparent text-blue-200 border-blue-200/30'}`}
                >
                  A-Z ↑
                </button>
                <button 
                  onClick={() => setSortOrder(sortOrder === 'desc' ? 'none' : 'desc')}
                  className={`flex-none px-3 py-1.5 rounded-lg text-[10px] font-bold border transition ${sortOrder === 'desc' ? 'bg-white text-blue-900 border-white' : 'bg-transparent text-blue-200 border-blue-200/30'}`}
                >
                  Z-A ↓
                </button>
              </div>
            )}

            {activeTab === 'browse' && discoverMode === 'mtis' && (
              <div className="relative">
                <input 
                  placeholder="Filter by location (City/State)..." 
                  className="w-full bg-white/10 border-none rounded-xl py-2 px-10 text-xs text-white placeholder-blue-200/50 outline-none"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                />
                <svg className="w-4 h-4 absolute left-3 top-2.5 text-blue-200/50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              </div>
            )}
          </div>
        )}
      </div>

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 pb-24">
        {activeTab === 'browse' && (
          <div className="space-y-4">
            {discoverMode !== 'finder' && discoverMode !== 'mti-finder' && (
              <div className="flex justify-between items-center ml-1">
                <h3 className="font-bold text-slate-800">
                  {discoverMode === 'courses' ? 'Available Courses' : 'Maritime Institutes'}
                </h3>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  {discoverMode === 'courses' ? `${filteredCourses.length} Found` : `${filteredMTIs.length} Found`}
                </span>
              </div>
            )}

            {discoverMode === 'courses' && (
              filteredCourses.length === 0 ? <p className="text-center text-slate-400 py-10">No courses found</p> : 
              filteredCourses.map(course => (
                <div key={course.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 transition hover:shadow-md animate-in slide-in-from-bottom duration-300">
                  <div onClick={() => setSelectedCourse(course)} className="cursor-pointer">
                    <div className="flex justify-between">
                      <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-2 py-1 rounded-full uppercase">{course.duration}</span>
                      <button onClick={(e) => { e.stopPropagation(); handleWishlist(course.id); }}>
                        <svg className={`w-5 h-5 ${wishlistIds.includes(course.id) ? 'text-red-500 fill-current' : 'text-slate-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
                      </button>
                    </div>
                    <h4 className="font-bold text-lg text-slate-900 mt-2">{course.courseName}</h4>
                    <p className="text-slate-500 text-xs mb-3">{mtis.find(m => m.id === course.mtiId)?.instituteName}</p>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t border-slate-50">
                    <span className="text-blue-900 font-bold text-lg">₹{course.fee.toLocaleString()}</span>
                    <button onClick={() => handleApply(course)} className="bg-blue-900 text-white text-xs px-5 py-2.5 rounded-xl font-bold shadow-md">Apply Now</button>
                  </div>
                </div>
              ))
            )}

            {discoverMode === 'mtis' && (
              filteredMTIs.length === 0 ? <p className="text-center text-slate-400 py-10">No institutes found</p> : 
              filteredMTIs.map(mti => (
                <div 
                  key={mti.id} 
                  onClick={() => setSelectedMTI(mti)}
                  className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 cursor-pointer hover:shadow-md transition group animate-in slide-in-from-bottom duration-300"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition">{mti.instituteName}</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">MTI No: {mti.mtiNumber}</p>
                      <div className="flex items-center mt-3 text-slate-500">
                        <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                        <span className="text-xs">{mti.city}, {mti.state}</span>
                      </div>
                    </div>
                    <div className="bg-blue-50 p-2 rounded-xl text-blue-600">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-50 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-blue-900 uppercase tracking-widest">
                      {courses.filter(c => c.mtiId === mti.id).length} Courses Listed
                    </span>
                    <span className="text-blue-600 text-[10px] font-bold uppercase">View Details →</span>
                  </div>
                </div>
              ))
            )}

            {discoverMode === 'finder' && (
              <div className="space-y-6 animate-in fade-in duration-500">
                <div className="flex justify-between items-center px-1">
                  <h3 className="font-bold text-slate-800">Institutes offering {selectedCourseFinderName}</h3>
                  <button 
                    onClick={() => { setDiscoverMode('courses'); setSelectedCourseFinderName(''); setCourseFinderResults([]); setSelectedMTIFinderId(''); setMtiFinderResults([]); }}
                    className="text-[10px] font-bold text-blue-600 uppercase tracking-widest"
                  >
                    Clear Search
                  </button>
                </div>

                {courseFinderResults.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {courseFinderResults.map((result, idx) => (
                      <div key={idx} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition group">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h5 className="font-bold text-slate-900 group-hover:text-blue-600 transition">{result.mti.instituteName}</h5>
                            <p className="text-xs text-slate-500 flex items-center mt-1">
                              <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                              {result.mti.city}, {result.mti.state}
                            </p>
                          </div>
                          <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-3 py-1 rounded-full uppercase">
                            ₹{result.course.fee.toLocaleString()}
                          </span>
                        </div>
                        
                        <div className="bg-slate-50 p-3 rounded-2xl mb-4 space-y-2">
                          <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-slate-400">
                            <span>Duration</span>
                            <span className="text-slate-700">{result.course.duration}</span>
                          </div>
                          <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-slate-400">
                            <span>Eligibility</span>
                            <span className="text-slate-700 truncate max-w-[150px]">{result.course.eligibility}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                          <button 
                            onClick={() => setSelectedCourse(result.course)}
                            className="text-xs font-bold text-slate-600 hover:text-blue-600 transition"
                          >
                            View Details
                          </button>
                          <button 
                            onClick={() => handleApply(result.course)}
                            className="bg-blue-900 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-blue-800 transition active:scale-95"
                          >
                            Apply Now
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200">
                    <p className="text-slate-400">No institutes found offering this course.</p>
                  </div>
                )}
              </div>
            )}

            {discoverMode === 'mti-finder' && (
              <div className="space-y-6 animate-in fade-in duration-500">
                <div className="flex justify-between items-center px-1">
                  <h3 className="font-bold text-slate-800">
                    Courses at {mtis.find(m => m.id === selectedMTIFinderId)?.instituteName}
                  </h3>
                  <button 
                    onClick={() => { setDiscoverMode('courses'); setSelectedCourseFinderName(''); setCourseFinderResults([]); setSelectedMTIFinderId(''); setMtiFinderResults([]); }}
                    className="text-[10px] font-bold text-blue-600 uppercase tracking-widest"
                  >
                    Clear Search
                  </button>
                </div>

                {mtiFinderResults.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {mtiFinderResults.map((course) => (
                      <div key={course.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 hover:shadow-md transition group">
                        <div className="flex justify-between items-start mb-4">
                          <h5 className="font-bold text-slate-900 group-hover:text-blue-600 transition">{course.courseName}</h5>
                          <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-3 py-1 rounded-full uppercase shrink-0">
                            ₹{course.fee.toLocaleString()}
                          </span>
                        </div>
                        
                        <div className="bg-slate-50 p-3 rounded-2xl mb-4 space-y-2">
                          <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-slate-400">
                            <span>Duration</span>
                            <span className="text-slate-700">{course.duration}</span>
                          </div>
                          <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-slate-400">
                            <span>Eligibility</span>
                            <span className="text-slate-700 truncate max-w-[150px]">{course.eligibility}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                          <button 
                            onClick={() => setSelectedCourse(course)}
                            className="text-xs font-bold text-slate-600 hover:text-blue-600 transition"
                          >
                            View Details
                          </button>
                          <button 
                            onClick={() => handleApply(course)}
                            className="bg-blue-900 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-blue-800 transition active:scale-95"
                          >
                            Apply Now
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200">
                    <p className="text-slate-400">No courses listed for this institute.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'wishlist' && (
          <div className="space-y-4 animate-in fade-in">
            <h3 className="font-bold text-slate-800 ml-1">My Wishlist</h3>
            {wishlistCourses.length === 0 ? <p className="text-center text-slate-400 py-10">Empty</p> : 
              wishlistCourses.map(course => (
                <div key={course.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex justify-between items-center">
                  <div onClick={() => setSelectedCourse(course)} className="cursor-pointer">
                    <h4 className="font-bold text-slate-900">{course.courseName}</h4>
                    <p className="text-xs text-slate-400">{mtis.find(m => m.id === course.mtiId)?.instituteName}</p>
                  </div>
                  <button onClick={() => handleWishlist(course.id)} className="text-red-500"><svg className="w-5 h-5 fill-current" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
                </div>
              ))
            }
          </div>
        )}

        {activeTab === 'applications' && (
          <div className="space-y-4">
            <h3 className="font-bold text-slate-800 ml-1">Submissions</h3>
            {applications.length === 0 ? <p className="text-center text-slate-400 py-10">No applications</p> : 
              applications.map(app => {
                const course = courses.find(c => c.id === app.courseId);
                return (
                  <div key={app.id} className="bg-white p-4 rounded-2xl border border-slate-100">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-slate-900">{course?.courseName}</h4>
                        <p className="text-xs text-slate-500">{mtis.find(m => m.id === app.mtiId)?.instituteName}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase ${app.status === 'accepted' ? 'bg-green-100 text-green-700' : app.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {app.status}
                      </span>
                    </div>
                  </div>
                );
              })
            }
          </div>
        )}

        {activeTab === 'profile' && (
           <div className="space-y-6">
              <div className="bg-white p-6 rounded-3xl text-center shadow-sm border border-slate-100 relative">
                 <div 
                  className="w-24 h-24 bg-blue-100 rounded-3xl mx-auto mb-4 flex items-center justify-center text-blue-900 text-3xl font-bold ring-4 ring-white shadow-inner cursor-pointer overflow-hidden group"
                  onClick={() => triggerFilePicker('profileImage')}
                 >
                    {student?.profileData?.profileImage ? (
                      <img src={student.profileData.profileImage} className="w-full h-full object-cover" alt="Profile" />
                    ) : (
                      user.name[0]
                    )}
                 </div>
                 <h3 className="font-bold text-xl text-slate-900">{user.name}</h3>
                 <button 
                  onClick={() => setIsEditingProfile(true)} 
                  className="text-xs text-blue-600 font-bold bg-blue-50 px-3 py-1 rounded-full mt-2"
                 >
                    Edit Full Profile
                 </button>
              </div>

              {/* Document Wallet Summary */}
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                 <h4 className="font-bold text-slate-800 mb-4 flex items-center">
                   <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
                   Document Wallet
                 </h4>
                 <div className="grid grid-cols-1 gap-3">
                   {['doc1', 'doc2', 'doc3'].map((slot, idx) => {
                     const hasDoc = !!student?.profileData?.documents?.[slot as keyof typeof student.profileData.documents];
                     return (
                      <div key={slot} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                         <span className="text-xs font-bold text-slate-700">Doc {idx + 1}</span>
                         <button onClick={() => triggerFilePicker(slot as any)} className="text-[10px] bg-blue-900 text-white px-3 py-1.5 rounded-lg font-bold">
                           {hasDoc ? 'Replace' : 'Upload'}
                         </button>
                      </div>
                     );
                   })}
                 </div>
              </div>

              <div className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-100">
                 <button onClick={() => setIsChangingPassword(true)} className="w-full text-left p-5 border-b border-slate-50 flex justify-between items-center group">
                    <span className="text-slate-700 text-sm font-bold">Account Security</span>
                    <svg className="w-4 h-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
                 </button>
                 <button onClick={() => setShowSupport(true)} className="w-full text-left p-5 border-b border-slate-50 flex justify-between items-center group">
                    <span className="text-slate-700 text-sm font-bold">Support & Feedback</span>
                    <svg className="w-4 h-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>
                 </button>
                 <button onClick={onLogout} className="w-full text-left p-5 text-red-600 font-bold flex justify-between items-center">
                    <span>Sign Out</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17 16l4-4m0 0l-4-4m4 4H7"/></svg>
                 </button>
              </div>
           </div>
        )}
      </div>

      {/* Course Details Modal - Updated for complete details */}
      {selectedCourse && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
           <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-4 animate-in zoom-in shadow-2xl overflow-y-auto max-h-[90vh]">
              <div className="flex justify-between items-start">
                <h3 className="text-2xl font-extrabold text-blue-900 leading-tight">{selectedCourse.courseName}</h3>
                <button onClick={() => setSelectedCourse(null)} className="text-slate-400 p-1">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
              
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-1">Offered By</p>
                <p className="text-sm font-bold text-blue-900">{mtis.find(m => m.id === selectedCourse.mtiId)?.instituteName}</p>
                <p className="text-[10px] text-blue-600 mt-1">
                  {mtis.find(m => m.id === selectedCourse.mtiId)?.city}, {mtis.find(m => m.id === selectedCourse.mtiId)?.state}
                </p>
                <p className="text-[10px] text-blue-400 mt-2">
                  Address: {mtis.find(m => m.id === selectedCourse.mtiId)?.address}
                </p>
              </div>
              
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
                 <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Description</p>
                    <p className="text-xs text-slate-700 leading-relaxed">{selectedCourse.description || "Standard maritime training module."}</p>
                 </div>
                 
                 <div className="grid grid-cols-2 gap-4">
                    <div>
                       <p className="text-[8px] font-bold text-slate-400 uppercase">Duration</p>
                       <p className="text-xs font-bold text-slate-900">{selectedCourse.duration}</p>
                    </div>
                    <div>
                       <p className="text-[8px] font-bold text-slate-400 uppercase">Eligibility</p>
                       <p className="text-xs font-bold text-slate-900">{selectedCourse.eligibility}</p>
                    </div>
                    <div>
                       <p className="text-[8px] font-bold text-slate-400 uppercase">Course Fee</p>
                       <p className="text-xs font-bold text-blue-700">₹{selectedCourse.fee.toLocaleString()}</p>
                    </div>
                    <div>
                       <p className="text-[8px] font-bold text-slate-400 uppercase">Seats Intake</p>
                       <p className="text-xs font-bold text-slate-900">{selectedCourse.seatsAvailable}</p>
                    </div>
                    <div className="col-span-2">
                       <p className="text-[8px] font-bold text-slate-400 uppercase">Date of Commencement of Batch</p>
                       <p className="text-xs font-bold text-slate-900">{selectedCourse.commencementDate || "Batch commencement status yet to be updated"}</p>
                    </div>
                    <div className="col-span-2">
                       <p className="text-[8px] font-bold text-slate-400 uppercase">Additional Details</p>
                       <p className="text-xs text-slate-700 leading-relaxed">{selectedCourse.additionalDetails || "No additional details provided."}</p>
                    </div>
                 </div>
              </div>

              <div className="flex flex-col space-y-2 pt-4">
                 <button onClick={() => handleApply(selectedCourse)} className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Apply Now</button>
                 <button 
                  onClick={() => setIsLeavingQuery(true)} 
                  className="w-full bg-white border-2 border-blue-900 text-blue-900 font-bold py-4 rounded-2xl active:scale-95 transition"
                 >
                   Leave a Query
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* MTI Details Modal */}
      {selectedMTI && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] p-8 space-y-6 animate-in zoom-in shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 leading-tight">{selectedMTI.instituteName}</h3>
                <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mt-1">MTI No: {selectedMTI.mtiNumber}</p>
              </div>
              <button onClick={() => setSelectedMTI(null)} className="text-slate-400 p-1">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Campus Information</h4>
              <div className="space-y-3">
                <div className="flex items-start">
                  <svg className="w-4 h-4 text-blue-900 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                  <p className="text-xs text-slate-700">{selectedMTI.address}, {selectedMTI.city}, {selectedMTI.state} - {selectedMTI.pin}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Courses Offered</h4>
              {courses.filter(c => c.mtiId === selectedMTI.id).length === 0 ? (
                <p className="text-center text-slate-400 py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200">No courses listed currently</p>
              ) : (
                <div className="space-y-3">
                  {courses.filter(c => c.mtiId === selectedMTI.id).map(course => (
                    <div key={course.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                      <div className="flex justify-between items-start">
                        <div>
                          <h5 className="font-bold text-slate-900 text-sm">{course.courseName}</h5>
                          <p className="text-[10px] text-slate-500 mt-0.5">{course.duration} • ₹{course.fee.toLocaleString()}</p>
                        </div>
                        <button 
                          onClick={() => handleApply(course)}
                          className="bg-blue-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-sm active:scale-95 transition"
                        >
                          Apply
                        </button>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[9px] text-slate-400 font-bold uppercase">Eligibility: {course.eligibility}</span>
                        <button 
                          onClick={() => { setSelectedMTI(null); setSelectedCourse(course); }}
                          className="text-blue-600 text-[9px] font-bold uppercase"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button 
              onClick={() => setSelectedMTI(null)} 
              className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition"
            >
              Back to Discover
            </button>
          </div>
        </div>
      )}

      {/* Leave a Query Modal */}
      {isLeavingQuery && selectedCourse && (
        <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
          <form onSubmit={handleSendQuery} className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-4 animate-in zoom-in shadow-2xl">
            <div className="text-center">
              <h3 className="text-xl font-bold text-slate-900">Send Inquiry</h3>
              <p className="text-xs text-slate-500 mt-1">To: {mtis.find(m => m.id === selectedCourse.mtiId)?.instituteName}</p>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Your Message</label>
              <textarea 
                required
                rows={4}
                placeholder="Ask about batch dates, documents, etc..." 
                className="w-full p-4 bg-slate-50 rounded-2xl border-none ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 transition resize-none mt-1 text-sm"
                value={queryMessage}
                onChange={e => setQueryMessage(e.target.value)}
              />
            </div>
            <div className="flex flex-col space-y-2 pt-2">
              <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Send Message</button>
              <button type="button" onClick={() => setIsLeavingQuery(false)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Support & Feedback Modal */}
      {showSupport && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
           <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-6 shadow-2xl animate-in zoom-in duration-300">
              <div className="text-center">
                <div className="w-16 h-16 bg-blue-50 text-blue-900 rounded-2xl mx-auto flex items-center justify-center mb-4">
                   <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
                </div>
                <h3 className="text-xl font-bold text-slate-900">Support & Feedback</h3>
                <p className="text-xs text-slate-500 mt-1 uppercase font-bold tracking-widest">Help Center</p>
              </div>
              
              <div className="space-y-4">
                 <div className="flex items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center mr-4 text-blue-900">
                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/></svg>
                    </div>
                    <div>
                       <p className="text-[10px] font-bold text-slate-400 uppercase">Call Support</p>
                       <a href="tel:+911234567890" className="text-sm font-bold text-blue-900">+91 1234567890</a>
                    </div>
                 </div>

                 <div className="flex items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center mr-4 text-blue-900">
                       <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                    </div>
                    <div>
                       <p className="text-[10px] font-bold text-slate-400 uppercase">Email Support</p>
                       <a href="mailto:testing@naved.com" className="text-sm font-bold text-blue-900">testing@naved.com</a>
                    </div>
                 </div>
              </div>

              <button 
                onClick={() => setShowSupport(false)} 
                className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition"
              >
                Close
              </button>
           </div>
        </div>
      )}

      {/* Profile Edit Popup Modal */}
      {isEditingProfile && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
           <form onSubmit={saveProfile} className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh] animate-in zoom-in duration-300">
              <div className="text-center">
                <h3 className="text-xl font-bold text-slate-900">Edit Full Profile</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Update details for database</p>
              </div>

              {/* Profile Image Section */}
              <div className="flex flex-col items-center">
                 <div 
                  className="w-24 h-24 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-900 text-3xl font-bold ring-4 ring-slate-50 shadow-inner overflow-hidden relative group cursor-pointer"
                  onClick={() => triggerFilePicker('profileImage')}
                 >
                    {editForm.profileImage ? (
                      <img src={editForm.profileImage} className="w-full h-full object-cover" alt="Preview" />
                    ) : (
                      editForm.name[0] || '?'
                    )}
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300">
                       <span className="text-[10px] text-white font-bold uppercase">Change</span>
                    </div>
                 </div>
                 <button 
                  type="button" 
                  onClick={() => triggerFilePicker('profileImage')}
                  className="text-[10px] text-blue-600 font-bold mt-2 underline"
                 >
                   Upload New Profile Picture
                 </button>
              </div>

              <div className="space-y-4">
                 <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Full Name</label>
                    <input 
                      placeholder="Enter Full Name" 
                      className="w-full p-4 bg-slate-50 rounded-xl text-sm border-none ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 transition" 
                      value={editForm.name} 
                      onChange={e => setEditForm({...editForm, name: e.target.value})} 
                      required
                    />
                 </div>
                 <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email ID</label>
                    <input 
                      placeholder="Email Address" 
                      type="email" 
                      className="w-full p-4 bg-slate-50 rounded-xl text-sm border-none ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 transition" 
                      value={editForm.email} 
                      onChange={e => setEditForm({...editForm, email: e.target.value})} 
                      required
                    />
                 </div>
                 <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Mobile Number</label>
                    <input 
                      placeholder="Mobile Number" 
                      className="w-full p-4 bg-slate-50 rounded-xl text-sm border-none ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 transition" 
                      value={editForm.mobile} 
                      onChange={e => setEditForm({...editForm, mobile: e.target.value})} 
                      required
                    />
                 </div>
                 <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Address</label>
                    <textarea 
                      placeholder="Full Residential Address" 
                      className="w-full p-4 bg-slate-50 rounded-xl text-sm border-none ring-1 ring-slate-200 focus:ring-2 focus:ring-blue-500 transition resize-none" 
                      rows={3}
                      value={editForm.address} 
                      onChange={e => setEditForm({...editForm, address: e.target.value})} 
                      required
                    />
                 </div>
              </div>
              
              <div className="flex flex-col space-y-2 pt-2">
                <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 transition">Save To Database</button>
                <button type="button" onClick={() => setIsEditingProfile(false)} className="w-full text-slate-400 text-xs py-2 font-bold uppercase tracking-widest">Cancel</button>
              </div>
           </form>
        </div>
      )}

      {/* Change Password Modal */}
      {isChangingPassword && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
           <form onSubmit={handleChangePassword} className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-4 animate-in zoom-in shadow-2xl">
              <h3 className="text-xl font-bold text-slate-900 text-center">Update Security</h3>
              <input type="password" required placeholder="Current Password" title="Old Password" className="w-full p-3 bg-slate-50 rounded-xl text-sm border border-slate-200" />
              <input type="password" required placeholder="New Password" title="New Password" className="w-full p-3 bg-slate-50 rounded-xl text-sm border border-slate-200" />
              <input type="password" required placeholder="Confirm New" title="Confirm Password" className="w-full p-3 bg-slate-50 rounded-xl text-sm border border-slate-200" />
              <button type="submit" className="w-full bg-blue-900 text-white font-bold py-4 rounded-2xl shadow-xl">Change Password</button>
              <button type="button" onClick={() => setIsChangingPassword(false)} className="w-full text-slate-400 text-xs py-2">Cancel</button>
           </form>
        </div>
      )}

      {/* Notifications Drawer */}
      {showNotifications && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end animate-in fade-in">
          <div className="bg-white w-full rounded-t-[2.5rem] p-8 max-h-[80vh] flex flex-col animate-in slide-in-from-bottom">
            <h3 className="text-xl font-bold text-slate-900 mb-6">Notifications</h3>
            <div className="flex-1 overflow-y-auto space-y-3 pb-6">
              {notifications.length === 0 ? <p className="text-center text-slate-400 py-10">No messages</p> : 
                notifications.map(n => (
                  <div key={n.id} className="p-4 rounded-2xl border bg-blue-50 border-blue-100">
                    <h4 className="font-bold text-sm text-slate-800">{n.title}</h4>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  </div>
                ))
              }
            </div>
            <button onClick={() => setShowNotifications(false)} className="w-full text-slate-400 text-xs font-bold py-4 uppercase">Dismiss</button>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 py-4 flex justify-between items-center max-w-[450px] mx-auto z-40 shadow-xl">
        <button onClick={() => setActiveTab('browse')} className={`flex flex-col items-center ${activeTab === 'browse' ? 'text-blue-900' : 'text-slate-300'}`}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          <span className="text-[10px] mt-1">Discover</span>
        </button>
        <button onClick={() => setActiveTab('wishlist')} className={`flex flex-col items-center ${activeTab === 'wishlist' ? 'text-blue-900' : 'text-slate-300'}`}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
          <span className="text-[10px] mt-1">Wishlist</span>
        </button>
        <button onClick={() => setActiveTab('applications')} className={`flex flex-col items-center ${activeTab === 'applications' ? 'text-blue-900' : 'text-slate-300'}`}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
          <span className="text-[10px] mt-1">Status</span>
        </button>
        <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center ${activeTab === 'profile' ? 'text-blue-900' : 'text-slate-300'}`}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
          <span className="text-[10px] mt-1">Profile</span>
        </button>
      </div>
      
      {/* Scroll to Top Button */}
      {showScrollTop && (
        <button 
          onClick={() => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-24 right-6 bg-blue-600 text-white p-4 rounded-full shadow-2xl z-[60] animate-in fade-in zoom-in duration-300 hover:bg-blue-700 transition active:scale-90"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 10l7-7m0 0l7 7m-7-7v18" />
          </svg>
        </button>
      )}

      {/* Floating Draggable Scrollbar - Specific for Discover Page */}
      {activeTab === 'browse' && scrollStats.height > scrollStats.client && (
        <div 
          ref={scrollbarTrackRef}
          className="fixed top-1/2 -translate-y-1/2 right-2 w-1.5 h-48 bg-slate-200/50 rounded-full z-50 backdrop-blur-sm group cursor-pointer overflow-hidden"
          onMouseDown={(e) => {
            setIsDraggingScrollbar(true);
            // Instant scroll to position
            const trackRect = scrollbarTrackRef.current!.getBoundingClientRect();
            const relativeY = e.clientY - trackRect.top;
            const percentage = Math.max(0, Math.min(1, relativeY / trackRect.height));
            const scrollHeight = scrollContainerRef.current!.scrollHeight - scrollContainerRef.current!.clientHeight;
            scrollContainerRef.current!.scrollTop = percentage * scrollHeight;
          }}
        >
          <div 
            className="absolute left-0 w-full bg-blue-600 rounded-full transition-all duration-75"
            style={{
              height: `${Math.max(20, (scrollStats.client / scrollStats.height) * 100)}%`,
              top: `${(scrollStats.top / (scrollStats.height - scrollStats.client)) * (100 - (scrollStats.client / scrollStats.height) * 100)}%`
            }}
          />
          {/* Draggable Handle */}
          <div 
            className="absolute left-1/2 -translate-x-1/2 w-4 h-4 bg-white border-2 border-blue-600 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
            style={{
              top: `${(scrollStats.top / (scrollStats.height - scrollStats.client)) * (100 - (scrollStats.client / scrollStats.height) * 100)}%`,
              marginTop: '0px'
            }}
          />
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;