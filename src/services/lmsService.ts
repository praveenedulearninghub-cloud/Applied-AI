import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  onSnapshot
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, isFirebaseEnabled, handleFirestoreError, OperationType } from './firebase';
import { Participant, Task, Submission, UserSession } from '../types';

// Admin emails preset
export const ADMIN_EMAILS = ["admin28@gmail.com", "admin29@gmail.com"];

// Local Schema Keys for fallback
const LOCAL_PARTICIPANTS_KEY = "applied_ai_participants";
const LOCAL_TASKS_KEY = "applied_ai_tasks";
const LOCAL_SUBMISSIONS_KEY = "applied_ai_submissions";

// Helper to seed initial sample data so the app looks ready to use in Standalone Mode
function getInitialParticipants(): Participant[] {
  const local = localStorage.getItem(LOCAL_PARTICIPANTS_KEY);
  if (local) return JSON.parse(local);
  
  const initial: Participant[] = [
    {
      id: "part_1",
      fullName: "Dr. Praveen Kumar",
      email: "praveen.kumar8696@gmail.com",
      mobileNumber: "9876543210",
      organization: "National Institute of Technology",
      courseName: "Applied AI Core Course",
      enrollmentDate: new Date("2026-06-01T10:00:00Z").toISOString(),
      status: "Active"
    },
    {
      id: "part_2",
      fullName: "Prof. Rajesh Sharma",
      email: "rajesh.sharma@example.com",
      mobileNumber: "9123456789",
      organization: "Indian Institute of Science",
      courseName: "Applied AI Core Course",
      enrollmentDate: new Date("2026-06-02T11:30:00Z").toISOString(),
      status: "Active"
    },
    {
      id: "part_3",
      fullName: "Ananya Iyer",
      email: "ananya.iyer@example.com",
      mobileNumber: "9898989898",
      organization: "BITS Pilani",
      courseName: "Generative AI for Educators",
      enrollmentDate: new Date("2026-06-03T09:15:00Z").toISOString(),
      status: "Inactive"
    }
  ];
  localStorage.setItem(LOCAL_PARTICIPANTS_KEY, JSON.stringify(initial));
  return initial;
}

function getInitialTasks(): Task[] {
  const local = localStorage.getItem(LOCAL_TASKS_KEY);
  if (local) return JSON.parse(local);

  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const initial: Task[] = [
    {
      id: "task_1",
      courseName: "Applied AI Core Course",
      day: 1,
      title: "Introduction to LLM Prompting Protocols",
      description: "Design an optimized zero-shot, prompt chain with custom constraints using a major LLM and draft a systematic comparison. Reflection and output submission is required in PDF format.",
      reflectionRequired: "Yes",
      fileUploadRequired: "Yes",
      allowedFileTypes: ["PDF"],
      maxFileSize: 20,
      startDate: yesterday.toISOString().split('T')[0],
      submissionDeadline: nextWeek.toISOString().split('T')[0],
      status: "Active"
    },
    {
      id: "task_2",
      courseName: "Applied AI Core Course",
      day: 2,
      title: "Retrieval Augmented Generation (RAG) Architecture Pipeline",
      description: "Implement a vector storage pipeline using a custom document and test retrieval accuracy against baseline keyword scoring. Reflections and pipeline outputs are required.",
      reflectionRequired: "Yes",
      fileUploadRequired: "Yes",
      allowedFileTypes: ["PDF", "ZIP"],
      maxFileSize: 20,
      startDate: yesterday.toISOString().split('T')[0],
      submissionDeadline: nextWeek.toISOString().split('T')[0],
      status: "Active"
    },
    {
      id: "task_3",
      courseName: "Generative AI for Educators",
      day: 1,
      title: "AI Assisted Syllabus Customization",
      description: "Prompt an LLM to automatically modularize and align a syllabus with national educational guidelines. Paste your reflection below.",
      reflectionRequired: "Yes",
      fileUploadRequired: "No",
      allowedFileTypes: ["PDF", "DOCX"],
      maxFileSize: 10,
      startDate: yesterday.toISOString().split('T')[0],
      submissionDeadline: nextWeek.toISOString().split('T')[0],
      status: "Active"
    },
    {
      id: "task_4",
      courseName: "Applied AI Core Course",
      day: 0,
      title: "Pre-Assessment Quiz & Orientation Feedback",
      description: "Submit your pre-assessment feedback report to analyze baseline AI competencies prior to initiating course modules.",
      reflectionRequired: "Yes",
      fileUploadRequired: "Yes",
      allowedFileTypes: ["PDF", "PNG", "JPG"],
      maxFileSize: 5,
      startDate: twoWeeksAgo.toISOString().split('T')[0],
      submissionDeadline: oneWeekAgo.toISOString().split('T')[0], // Passed deadline
      status: "Active"
    }
  ];
  localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(initial));
  return initial;
}

function getInitialSubmissions(): Submission[] {
  const local = localStorage.getItem(LOCAL_SUBMISSIONS_KEY);
  if (local) return JSON.parse(local);

  const initial: Submission[] = [
    {
      id: "sub_1",
      participantEmail: "rajesh.sharma@example.com",
      participantName: "Prof. Rajesh Sharma",
      taskId: "task_1",
      reflection: "This prompt design session helped me understand few-shot chains versus fine-tuning tradeoffs.",
      fileUrl: "",
      fileName: "prompt_comparison_report.pdf",
      timestamp: new Date().toISOString(),
      status: "Pending Review",
      adminComments: ""
    }
  ];
  localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(initial));
  return initial;
}

// Global state emitter for local fallback
type Callback = () => void;
const listeners = new Set<Callback>();
function notifyListeners() {
  listeners.forEach(cb => cb());
}

export function subscribeToLMSData(callback: Callback) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

// Core Services Class
export class LMSService {
  
  // Real-time collections listeners
  static subscribeParticipants(callback: (p: Participant[]) => void) {
    if (isFirebaseEnabled && db) {
      const q = collection(db, 'participants');
      return onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Participant));
        callback(data);
      }, (error) => {
        console.error("Participants subscription error, reading offline fallback:", error);
        callback(getInitialParticipants());
      });
    } else {
      callback(getInitialParticipants());
      return subscribeToLMSData(() => {
        callback(getInitialParticipants());
      });
    }
  }

  static subscribeTasks(callback: (t: Task[]) => void) {
    if (isFirebaseEnabled && db) {
      const q = collection(db, 'tasks');
      return onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        callback(data);
      }, (error) => {
        console.error("Tasks subscription error, reading offline fallback:", error);
        callback(getInitialTasks());
      });
    } else {
      callback(getInitialTasks());
      return subscribeToLMSData(() => {
        callback(getInitialTasks());
      });
    }
  }

  static subscribeSubmissions(callback: (s: Submission[]) => void) {
    if (isFirebaseEnabled && db) {
      const q = collection(db, 'submissions');
      return onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Submission));
        callback(data);
      }, (error) => {
        console.error("Submissions subscription error, reading offline fallback:", error);
        callback(getInitialSubmissions());
      });
    } else {
      callback(getInitialSubmissions());
      return subscribeToLMSData(() => {
        callback(getInitialSubmissions());
      });
    }
  }

  // Auth/Login Engine
  static async login(email: string): Promise<UserSession> {
    const trimmedEmail = email.trim().toLowerCase();
    
    // 1. Is Admin?
    if (ADMIN_EMAILS.includes(trimmedEmail)) {
      return {
        email: trimmedEmail,
        fullName: trimmedEmail === 'admin28@gmail.com' ? "Admin Team Alpha (28)" : "Admin Team Beta (29)",
        role: "admin"
      };
    }

    // 2. Check Participant Database
    let foundPart: Participant | undefined = undefined;

    if (isFirebaseEnabled && db) {
      try {
        const qSnap = await getDocs(query(collection(db, 'participants'), where('email', '==', trimmedEmail)));
        if (!qSnap.empty) {
          const docData = qSnap.docs[0].data() as Participant;
          foundPart = { id: qSnap.docs[0].id, ...docData };
        }
      } catch (err) {
        console.error("Firebase auth check error. Trying offline storage fallback:", err);
      }
    }

    // Falling back to local state if firebase search is empty or disabled
    if (!foundPart) {
      const parts = getInitialParticipants();
      foundPart = parts.find(p => p.email.toLowerCase() === trimmedEmail);
    }

    if (foundPart) {
      if (foundPart.status === 'Inactive') {
        throw new Error("This participant account is currently deactivated. Please contact the administrator.");
      }
      return {
        email: foundPart.email,
        fullName: foundPart.fullName,
        role: "participant",
        organization: foundPart.organization,
        courseName: foundPart.courseName
      };
    }

    throw new Error("Your email is not registered for this course. Please contact the administrator.");
  }

  // ---------------- PART_MANAGEMENT ----------------
  static async addParticipant(p: Omit<Participant, 'id'>): Promise<void> {
    const list = getInitialParticipants();
    const id = "part_" + Date.now();
    const newPart: Participant = { ...p, id };

    if (isFirebaseEnabled && db) {
      try {
        await setDoc(doc(collection(db, 'participants'), id), newPart);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `participants/${id}`);
      }
    }

    // Update local copy too so both stay updated synchronized
    list.push(newPart);
    localStorage.setItem(LOCAL_PARTICIPANTS_KEY, JSON.stringify(list));
    notifyListeners();
  }

  static async updateParticipant(id: string, updates: Partial<Participant>): Promise<void> {
    const list = getInitialParticipants();
    const idx = list.findIndex(p => p.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates };
      localStorage.setItem(LOCAL_PARTICIPANTS_KEY, JSON.stringify(list));
    }

    if (isFirebaseEnabled && db) {
      try {
        await updateDoc(doc(db, 'participants', id), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `participants/${id}`);
      }
    }

    notifyListeners();
  }

  static async deleteParticipant(id: string): Promise<void> {
    const list = getInitialParticipants();
    const filtered = list.filter(p => p.id !== id);
    localStorage.setItem(LOCAL_PARTICIPANTS_KEY, JSON.stringify(filtered));

    if (isFirebaseEnabled && db) {
      try {
        await deleteDoc(doc(db, 'participants', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `participants/${id}`);
      }
    }

    notifyListeners();
  }

  static async bulkImportParticipants(newArr: Omit<Participant, 'id' | 'enrollmentDate' | 'status'>[]): Promise<void> {
    const list = getInitialParticipants();
    const enrollmentDate = new Date().toISOString();

    for (const item of newArr) {
      // Avoid uploading direct duplicate emails
      if (list.some(p => p.email.toLowerCase() === item.email.toLowerCase())) continue;

      const id = "part_bulk_" + Math.random().toString(36).substr(2, 9);
      const entry: Participant = {
        id,
        fullName: item.fullName,
        email: item.email.trim().toLowerCase(),
        mobileNumber: item.mobileNumber || "N/A",
        organization: item.organization || "Independent",
        courseName: item.courseName || "Applied AI Core Course",
        enrollmentDate,
        status: "Active"
      };

      if (isFirebaseEnabled && db) {
        try {
          await setDoc(doc(collection(db, 'participants'), id), entry);
        } catch (err) {
          console.error("Bulk upload Firebase entry failure:", err);
        }
      }

      list.push(entry);
    }

    localStorage.setItem(LOCAL_PARTICIPANTS_KEY, JSON.stringify(list));
    notifyListeners();
  }

  // ---------------- TASK_MANAGEMENT ----------------
  static async addTask(t: Omit<Task, 'id'>): Promise<void> {
    const list = getInitialTasks();
    const id = "task_" + Date.now();
    const newTask: Task = { ...t, id };

    if (isFirebaseEnabled && db) {
      try {
        await setDoc(doc(collection(db, 'tasks'), id), newTask);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `tasks/${id}`);
      }
    }

    list.push(newTask);
    localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(list));
    notifyListeners();
  }

  static async updateTask(id: string, updates: Partial<Task>): Promise<void> {
    const list = getInitialTasks();
    const idx = list.findIndex(t => t.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates };
      localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(list));
    }

    if (isFirebaseEnabled && db) {
      try {
        await updateDoc(doc(db, 'tasks', id), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `tasks/${id}`);
      }
    }

    notifyListeners();
  }

  static async deleteTask(id: string): Promise<void> {
    const list = getInitialTasks();
    const filtered = list.filter(t => t.id !== id);
    localStorage.setItem(LOCAL_TASKS_KEY, JSON.stringify(filtered));

    if (isFirebaseEnabled && db) {
      try {
        await deleteDoc(doc(db, 'tasks', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `tasks/${id}`);
      }
    }

    notifyListeners();
  }

  // ---------------- SUBMISSION_MANAGEMENT ----------------
  static async submitTask(
    participantEmail: string,
    participantName: string,
    taskId: string,
    reflection: string,
    fileObj: File | null
  ): Promise<void> {
    // 1. Double check deadlines and duplicates
    const tasks = getInitialTasks();
    const relatedTask = tasks.find(t => t.id === taskId);
    if (!relatedTask) throw new Error("Requested task parameters not found.");

    const now = new Date();
    const dDate = new Date(relatedTask.submissionDeadline);
    // Align deadline to full end of that day (23:59:59) for high reliability
    dDate.setHours(23, 59, 59, 999);
    if (now.getTime() > dDate.getTime()) {
      throw new Error("Submission deadline has expired.");
    }

    // Duplicate submission checking
    const subs = getInitialSubmissions();
    const existingSubIdx = subs.findIndex(s => s.taskId === taskId && s.participantEmail.toLowerCase() === participantEmail.toLowerCase());
    
    if (existingSubIdx !== -1) {
      const currentSub = subs[existingSubIdx];
      if (currentSub.status === 'Pending Review' || currentSub.status === 'Verified') {
        throw new Error("You already have an active or verified submission for this task.");
      }
    }

    // Handle File Upload to Storage or fallback to base64 DataURL
    let fileUrl = "";
    let fileName = fileObj ? fileObj.name : "";

    if (fileObj) {
      // Validate file size
      if (fileObj.size > relatedTask.maxFileSize * 1024 * 1024) {
        throw new Error(`File size exceeds current allowed limit of ${relatedTask.maxFileSize}MB.`);
      }

      if (isFirebaseEnabled && storage) {
        try {
          const fileRef = ref(storage, `submissions/${participantEmail}/${taskId}_${fileObj.name}`);
          const uploadResult = await uploadBytes(fileRef, fileObj);
          fileUrl = await getDownloadURL(uploadResult.ref);
        } catch (storageErr) {
          console.error("Firebase Storage upload failure - using local fallback:", storageErr);
          fileUrl = URL.createObjectURL(fileObj);
        }
      } else {
        // Fallback: create object URL or standard inline base64
        fileUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(fileObj);
        });
      }
    }

    const id = existingSubIdx !== -1 ? subs[existingSubIdx].id : "sub_" + Date.now();
    const submissionBody: Submission = {
      id,
      participantEmail: participantEmail.toLowerCase(),
      participantName,
      taskId,
      reflection,
      fileUrl,
      fileName,
      timestamp: now.toISOString(),
      status: "Pending Review",
      adminComments: ""
    };

    if (isFirebaseEnabled && db) {
      try {
        await setDoc(doc(collection(db, 'submissions'), id), submissionBody);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `submissions/${id}`);
      }
    }

    if (existingSubIdx !== -1) {
      subs[existingSubIdx] = submissionBody;
    } else {
      subs.push(submissionBody);
    }

    localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(subs));
    notifyListeners();
  }

  static async reviewSubmission(
    id: string, 
    status: "Verified" | "Need Revision" | "Rejected", 
    comments: string
  ): Promise<void> {
    const list = getInitialSubmissions();
    const idx = list.findIndex(s => s.id === id);
    
    if (idx !== -1) {
      list[idx] = { 
        ...list[idx], 
        status, 
        adminComments: comments 
      };
      localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(list));
    }

    if (isFirebaseEnabled && db) {
      try {
        await updateDoc(doc(db, 'submissions', id), {
          status,
          adminComments: comments
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `submissions/${id}`);
      }
    }

    notifyListeners();
  }
}
