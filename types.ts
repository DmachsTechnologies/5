
export enum UserRole {
  STUDENT = 'student',
  MTI = 'mti',
  ADMIN = 'admin',
  INSTRUCTOR = 'instructor'
}

export enum VerificationStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected'
}

export enum ApplicationStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected'
}

export enum PaymentStatus {
  PAID = 'paid',
  UNPAID = 'unpaid'
}

export enum MTIRequestType {
  PROFILE_UPDATE = 'PROFILE_UPDATE',
  COURSE_ADD = 'COURSE_ADD',
  COURSE_UPDATE = 'COURSE_UPDATE',
  COURSE_DELETE = 'COURSE_DELETE'
}

export enum MTIRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  HOLD = 'HOLD'
}

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  mobile: string;
  status: 'active' | 'blocked';
  createdAt: string;
  deviceToken?: string;
}

export interface Student {
  id: string;
  userId: string;
  wishlist: string[];
  profileData: {
    address?: string;
    education?: string;
    dob?: string;
    profileImage?: string; // base64
    documents?: {
      doc1?: string; // url/base64
      doc2?: string;
      doc3?: string;
    };
  };
}

export interface MTI {
  id: string;
  userId: string;
  instituteName: string;
  mtiNumber: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  verificationStatus: VerificationStatus;
  status: 'active' | 'hidden';
  createdAt: string;
}

export interface Course {
  id: string;
  mtiId: string;
  courseName: string;
  duration: string;
  eligibility: string;
  fee: number;
  seatsAvailable: number;
  commencementDate?: string;
  description?: string;
  additionalDetails?: string;
  status?: 'active' | 'hidden';
  createdAt: string;
}

export interface CourseQuery {
  id: string;
  courseId: string;
  mtiId: string;
  studentId: string;
  message: string;
  createdAt: string;
}

export interface MTIRequest {
  id: string;
  mtiId: string;
  requestType: MTIRequestType;
  targetId?: string; // Course ID or MTI ID
  payload: any; // Proposed changes
  reason: string;
  status: MTIRequestStatus;
  adminRemark?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Application {
  id: string;
  studentId: string;
  courseId: string;
  mtiId: string;
  status: ApplicationStatus;
  paymentStatus: PaymentStatus;
  appliedAt: string;
}

export interface Payment {
  id: string;
  applicationId: string;
  amount: number;
  mode: 'online' | 'offline';
  status: 'success' | 'failed' | 'pending';
  transactionReference: string;
  createdAt: string;
}

export interface Document {
  id: string;
  mtiId: string;
  documentType: string;
  fileUrl: string;
  verified: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  sentBy: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  deliveryStatus: 'delivered' | 'failed';
}
