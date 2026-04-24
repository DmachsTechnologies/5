
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  onAuthStateChanged as firebaseOnAuthStateChanged, 
  signOut as firebaseSignOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  deleteDoc,
  getDoc,
  addDoc,
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { 
  User, UserRole, MTI, Student, Course, Application, Payment, 
  Document, Notification, MTIRequest, CourseQuery, 
  VerificationStatus, MTIRequestStatus, ApplicationStatus, PaymentStatus, MTIRequestType 
} from './types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Validate config
if (!firebaseConfig.apiKey) {
  console.error("Firebase API Key is missing. Please set VITE_FIREBASE_API_KEY in your environment variables.");
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const firestore = getFirestore(app);

// --- AUTH HELPERS ---
export const signIn = (email: string, pass: string) => {
  return signInWithEmailAndPassword(auth, email, pass);
};

export const signUp = (email: string, pass: string) => {
  return createUserWithEmailAndPassword(auth, email, pass);
};

export const sendPasswordReset = (email: string) => {
  return sendPasswordResetEmail(auth, email);
};

export const onAuthStateChanged = (authObj: any, callback: (user: any) => void) => {
  return firebaseOnAuthStateChanged(authObj, callback);
};

export const signOut = async () => {
  await firebaseSignOut(auth);
};

// --- ERROR HANDLING ---
interface FirestoreErrorInfo {
  error: string;
  operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
  path: string | null;
  authInfo: {
    userId: string;
    email: string;
    emailVerified: boolean;
    isAnonymous: boolean;
    providerInfo: { providerId: string; displayName: string; email: string; }[];
  }
}

const handleFirestoreError = (error: any, operation: FirestoreErrorInfo['operationType'], path: string | null = null) => {
  if (error?.message?.includes('insufficient permissions')) {
    const user = auth.currentUser;
    const errorInfo: FirestoreErrorInfo = {
      error: error.message,
      operationType: operation,
      path: path,
      authInfo: {
        userId: user?.uid || 'unauthenticated',
        email: user?.email || '',
        emailVerified: user?.emailVerified || false,
        isAnonymous: user?.isAnonymous || false,
        providerInfo: user?.providerData.map(p => ({
          providerId: p.providerId,
          displayName: p.displayName || '',
          email: p.email || ''
        })) || []
      }
    };
    throw new Error(JSON.stringify(errorInfo));
  }
  throw error;
};

// --- DATABASE ---
const COLLECTIONS = {
  USERS: 'users',
  STUDENTS: 'students',
  MTIS: 'mtis',
  COURSES: 'courses',
  APPLICATIONS: 'applications',
  PAYMENTS: 'payments',
  NOTIFICATIONS: 'notifications',
  MTI_REQUESTS: 'mti_requests',
  DOCUMENTS: 'documents',
  COURSE_QUERIES: 'course_queries'
};

export const db = {
  // USERS
  getUsers: async (): Promise<User[]> => {
    try {
      const snapshot = await getDocs(collection(firestore, COLLECTIONS.USERS));
      return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as User));
    } catch (err) {
      return handleFirestoreError(err, 'list', COLLECTIONS.USERS);
    }
  },
  getUserById: async (id: string): Promise<User | null> => {
    try {
      const userDoc = await getDoc(doc(firestore, COLLECTIONS.USERS, id));
      if (userDoc.exists()) {
        return { id: userDoc.id, ...(userDoc.data() as any) } as User;
      }
      return null;
    } catch (err) {
      return handleFirestoreError(err, 'get', `${COLLECTIONS.USERS}/${id}`);
    }
  },
  getUserByEmail: async (email: string): Promise<User | null> => {
    const q = query(collection(firestore, COLLECTIONS.USERS), where('email', '==', email));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      return { id: doc.id, ...(doc.data() as any) } as User;
    }
    return null;
  },
  addUser: async (user: User) => {
    const { id, ...data } = user;
    await setDoc(doc(firestore, COLLECTIONS.USERS, id), data);
  },
  updateUser: async (id: string, updates: Partial<User>) => {
    await updateDoc(doc(firestore, COLLECTIONS.USERS, id), updates);
  },

  // STUDENTS
  getStudents: async (): Promise<Student[]> => {
    const snapshot = await getDocs(collection(firestore, COLLECTIONS.STUDENTS));
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as Student));
  },
  addStudent: async (student: Student) => {
    const { id, ...data } = student;
    await setDoc(doc(firestore, COLLECTIONS.STUDENTS, id), data);
  },
  updateStudentProfile: async (id: string, profileUpdates: any) => {
    const studentDoc = doc(firestore, COLLECTIONS.STUDENTS, id);
    const studentSnap = await getDoc(studentDoc);
    if (studentSnap.exists()) {
      const currentProfile = studentSnap.data().profileData || {};
      await updateDoc(studentDoc, {
        profileData: { ...currentProfile, ...profileUpdates }
      });
    }
  },
  updateWishlist: async (studentId: string, courseId: string) => {
    const studentDoc = doc(firestore, COLLECTIONS.STUDENTS, studentId);
    const studentSnap = await getDoc(studentDoc);
    if (studentSnap.exists()) {
      const wishlist = studentSnap.data().wishlist || [];
      const newWishlist = wishlist.includes(courseId)
        ? wishlist.filter((id: string) => id !== courseId)
        : [...wishlist, courseId];
      await updateDoc(studentDoc, { wishlist: newWishlist });
    }
  },

  // MTIS
  getMTIs: async (): Promise<MTI[]> => {
    const snapshot = await getDocs(collection(firestore, COLLECTIONS.MTIS));
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as MTI));
  },
  addMTI: async (mti: MTI) => {
    const { id, ...data } = mti;
    await setDoc(doc(firestore, COLLECTIONS.MTIS, id), data);
  },
  updateMTIVerification: async (id: string, status: VerificationStatus) => {
    await updateDoc(doc(firestore, COLLECTIONS.MTIS, id), { verificationStatus: status });
  },
  updateMTI: async (id: string, data: Partial<MTI>) => {
    await updateDoc(doc(firestore, COLLECTIONS.MTIS, id), data);
  },
  toggleMTIVisibility: async (id: string) => {
    const mtiDoc = doc(firestore, COLLECTIONS.MTIS, id);
    const mtiSnap = await getDoc(mtiDoc);
    if (mtiSnap.exists()) {
      const currentStatus = mtiSnap.data().status;
      await updateDoc(mtiDoc, { status: currentStatus === 'active' ? 'hidden' : 'active' });
    }
  },
  deleteMTI: async (id: string) => {
    await deleteDoc(doc(firestore, COLLECTIONS.MTIS, id));
    // Also delete associated courses
    const coursesSnapshot = await getDocs(query(collection(firestore, COLLECTIONS.COURSES), where('mtiId', '==', id)));
    for (const d of coursesSnapshot.docs) {
      await deleteDoc(doc(firestore, COLLECTIONS.COURSES, d.id));
    }
  },

  // COURSES
  getCourses: async (): Promise<Course[]> => {
    try {
      const snapshot = await getDocs(collection(firestore, COLLECTIONS.COURSES));
      return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as Course));
    } catch (err) {
      return handleFirestoreError(err, 'list', COLLECTIONS.COURSES);
    }
  },
  addCourse: async (course: Course) => {
    const { id, ...data } = course;
    await setDoc(doc(firestore, COLLECTIONS.COURSES, id), data);
  },
  updateCourse: async (id: string, updates: Partial<Course>) => {
    await updateDoc(doc(firestore, COLLECTIONS.COURSES, id), updates);
  },
  toggleCourseVisibility: async (id: string) => {
    const courseDoc = doc(firestore, COLLECTIONS.COURSES, id);
    const courseSnap = await getDoc(courseDoc);
    if (courseSnap.exists()) {
      const currentStatus = courseSnap.data().status;
      await updateDoc(courseDoc, { status: currentStatus === 'active' ? 'hidden' : 'active' });
    }
  },

  // APPLICATIONS
  getApplications: async (): Promise<Application[]> => {
    const snapshot = await getDocs(collection(firestore, COLLECTIONS.APPLICATIONS));
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as Application));
  },
  addApplication: async (app: Application) => {
    const { id, ...data } = app;
    await setDoc(doc(firestore, COLLECTIONS.APPLICATIONS, id), data);
  },
  updateApplicationStatus: async (id: string, status: ApplicationStatus) => {
    await updateDoc(doc(firestore, COLLECTIONS.APPLICATIONS, id), { status });
  },

  // PAYMENTS
  getPayments: async (): Promise<Payment[]> => {
    const snapshot = await getDocs(collection(firestore, COLLECTIONS.PAYMENTS));
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as Payment));
  },
  addPayment: async (payment: Payment) => {
    const { id, ...data } = payment;
    await setDoc(doc(firestore, COLLECTIONS.PAYMENTS, id), data);
  },

  // NOTIFICATIONS
  getNotifications: async (userId: string): Promise<Notification[]> => {
    const q = query(collection(firestore, COLLECTIONS.NOTIFICATIONS), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    const notifications = snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as Notification));
    return notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },
  addNotification: async (userId: string, sentBy: string, title: string, message: string) => {
    await addDoc(collection(firestore, COLLECTIONS.NOTIFICATIONS), {
      userId,
      sentBy,
      title,
      message,
      read: false,
      createdAt: new Date().toISOString(),
      deliveryStatus: 'delivered'
    });
  },

  markNotificationAsRead: async (notificationId: string) => {
    const docRef = doc(firestore, COLLECTIONS.NOTIFICATIONS, notificationId);
    await updateDoc(docRef, { read: true });
  },

  // MTI REQUESTS
  getMTIRequests: async (mtiId?: string): Promise<MTIRequest[]> => {
    let q = collection(firestore, COLLECTIONS.MTI_REQUESTS) as any;
    if (mtiId) {
      q = query(q, where('mtiId', '==', mtiId));
    }
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as MTIRequest));
  },
  addMTIRequest: async (req: MTIRequest) => {
    const { id, ...data } = req;
    // Remove undefined fields to prevent Firestore errors
    Object.keys(data).forEach(key => (data as any)[key] === undefined && delete (data as any)[key]);
    await setDoc(doc(firestore, COLLECTIONS.MTI_REQUESTS, id), data);
  },
  processMTIRequest: async (requestId: string, status: MTIRequestStatus, adminRemark: string, adminId: string) => {
    const reqDoc = doc(firestore, COLLECTIONS.MTI_REQUESTS, requestId);
    const reqSnap = await getDoc(reqDoc);
    if (reqSnap.exists()) {
      const req = { id: reqSnap.id, ...reqSnap.data() } as MTIRequest;
      await updateDoc(reqDoc, {
        status,
        adminRemark,
        updatedAt: new Date().toISOString()
      });

      if (status === MTIRequestStatus.APPROVED) {
        if (req.requestType === MTIRequestType.COURSE_ADD) {
          await db.addCourse(req.payload);
        } else if (req.requestType === MTIRequestType.COURSE_UPDATE) {
          await db.updateCourse(req.targetId!, req.payload);
        } else if (req.requestType === MTIRequestType.COURSE_DELETE) {
          await deleteDoc(doc(firestore, COLLECTIONS.COURSES, req.targetId!));
        } else if (req.requestType === MTIRequestType.PROFILE_UPDATE) {
          await updateDoc(doc(firestore, COLLECTIONS.MTIS, req.targetId!), req.payload);
        }
      }

      // Notify MTI
      const mtiSnap = await getDoc(doc(firestore, COLLECTIONS.MTIS, req.mtiId));
      if (mtiSnap.exists()) {
        const mti = mtiSnap.data() as MTI;
        const statusText = status === MTIRequestStatus.HOLD ? 'put on hold' : status.toLowerCase();
        await db.addNotification(
          mti.userId, 
          adminId, 
          `Request ${status}`, 
          `Your request for ${req.requestType.replace('_', ' ')} has been ${statusText}. ${adminRemark ? 'Remark: ' + adminRemark : ''}`
        );
      }
    }
  },

  // DOCUMENTS
  getDocuments: async (): Promise<Document[]> => {
    const snapshot = await getDocs(collection(firestore, COLLECTIONS.DOCUMENTS));
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as Document));
  },
  addDocument: async (docObj: Document) => {
    const { id, ...data } = docObj;
    await setDoc(doc(firestore, COLLECTIONS.DOCUMENTS, id), data);
  },

  // COURSE QUERIES
  getCourseQueries: async (mtiId?: string): Promise<CourseQuery[]> => {
    let q = collection(firestore, COLLECTIONS.COURSE_QUERIES) as any;
    if (mtiId) {
      q = query(q, where('mtiId', '==', mtiId));
    }
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) } as CourseQuery));
  },
  addCourseQuery: async (queryObj: CourseQuery) => {
    const { id, ...data } = queryObj;
    await setDoc(doc(firestore, COLLECTIONS.COURSE_QUERIES, id), data);
  },

  // SEED USER (Utility for Admin/MTI)
  seedUser: async (email: string, pass: string, role: UserRole) => {
    try {
      // Try to sign in first
      const userCredential = await signIn(email, pass);
      const firebaseUser = userCredential.user;
      
      // Check if user exists in Firestore
      const user = await db.getUserById(firebaseUser.uid);
      if (!user) {
        await db.addUser({
          id: firebaseUser.uid,
          email: email,
          name: role === UserRole.ADMIN ? 'System Admin' : 'Institute Admin',
          role: role,
          mobile: '0000000000',
          status: 'active',
          createdAt: new Date().toISOString()
        });
      } else if (user.role !== role) {
        await db.updateUser(firebaseUser.uid, { role: role });
      }
      return { success: true, message: 'User verified/updated' };
    } catch (err: any) {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        // Check if user exists in Firestore with this email but not in Auth
        const firestoreUser = await db.getUserByEmail(email);
        if (firestoreUser && firestoreUser.role === role) {
          try {
            const userCredential = await signUp(email, pass);
            const firebaseUser = userCredential.user;
            
            // If the ID in Firestore is different from Auth UID, update it
            if (firestoreUser.id !== firebaseUser.uid) {
              const oldId = firestoreUser.id;
              // Add new record with Auth UID
              await db.addUser({ ...firestoreUser, id: firebaseUser.uid });
              
              // Update MTI record if it exists
              const mtis = await db.getMTIs();
              const mti = mtis.find(m => m.userId === oldId);
              if (mti) {
                await db.updateMTI(mti.id, { userId: firebaseUser.uid });
              }
            }
            return { success: true, message: 'Account initialized successfully' };
          } catch (signUpErr: any) {
            return { success: false, message: signUpErr.message };
          }
        }

        // Fallback for hardcoded admin
        if (role === UserRole.ADMIN && email === 'navedapp.official@gmail.com') {
          try {
            const userCredential = await signUp(email, pass);
            const firebaseUser = userCredential.user;
            await db.addUser({
              id: firebaseUser.uid,
              email: email,
              name: 'System Admin',
              role: UserRole.ADMIN,
              mobile: '0000000000',
              status: 'active',
              createdAt: new Date().toISOString()
            });
            return { success: true, message: 'Admin created successfully' };
          } catch (signUpErr: any) {
            if (signUpErr.code === 'auth/email-already-in-use') {
              return { success: true, message: 'Admin already exists' };
            }
            return { success: false, message: signUpErr.message };
          }
        }
      }
      return { success: false, message: err.message };
    }
  }
};
