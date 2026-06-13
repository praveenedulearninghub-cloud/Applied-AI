export interface Participant {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  organization: string;
  courseName: string;
  enrollmentDate: string; // ISO String
  status: "Active" | "Inactive";
}

export interface Task {
  id: string;
  courseName: string;
  day: number;
  title: string;
  description: string;
  reflectionRequired: "Yes" | "No";
  fileUploadRequired: "Yes" | "No";
  allowedFileTypes: string[]; // e.g. ["PDF", "DOCX", "PPTX", "ZIP", "JPG", "JPEG", "PNG"]
  maxFileSize: number; // in MB
  startDate: string; // ISO String or YYYY-MM-DD
  submissionDeadline: string; // ISO String or YYYY-MM-DD
  status: "Active" | "Inactive";
}

export interface Submission {
  id: string;
  participantEmail: string;
  participantName: string;
  taskId: string;
  reflection: string;
  fileUrl: string; // Firebase Storage download url or base64 data url (offline mode)
  fileName: string;
  timestamp: string; // ISO String
  status: "Pending Review" | "Need Revision" | "Verified" | "Rejected";
  adminComments: string;
}

export interface UserSession {
  email: string;
  fullName: string;
  role: "admin" | "participant";
  organization?: string;
  courseName?: string;
}

export interface CourseAnalytic {
  courseName: string;
  totalParticipants: number;
  activeParticipants: number;
  totalTasks: number;
  totalSubmissions: number;
  pendingReviews: number;
  verifiedTasks: number;
  needRevisionCount: number;
  rejectedCount: number;
}
