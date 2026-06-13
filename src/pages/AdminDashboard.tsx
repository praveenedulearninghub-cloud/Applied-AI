import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { LMSService } from '../services/lmsService';
import { Participant, Task, Submission, CourseAnalytic } from '../types';
import { StandaloneWarning } from '../components/StandaloneWarning';
import { 
  Users, 
  FileCheck, 
  BookOpen, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  XSquare, 
  Plus, 
  Trash2, 
  Edit, 
  Search, 
  Upload, 
  Download, 
  Award, 
  LogOut, 
  Check, 
  ChevronRight, 
  BarChart2, 
  UserPlus, 
  Calendar,
  AlertCircle
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user, logout, isOfflineMode } = useAuth();
  const navigate = useNavigate();

  // Route security
  useEffect(() => {
    if (!user) {
      navigate('/');
    } else if (user.role !== 'admin') {
      navigate('/participant');
    }
  }, [user, navigate]);

  // Tab state
  const [activeTab, setActiveTab] = useState<'overview' | 'submissions' | 'participants' | 'tasks' | 'reports' | 'certificates'>('overview');

  // Core collections reactive states
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Subscriptions setup
  useEffect(() => {
    const unsubParticipants = LMSService.subscribeParticipants(setParticipants);
    const unsubTasks = LMSService.subscribeTasks(setTasks);
    const unsubSubmissions = LMSService.subscribeSubmissions(setSubmissions);

    return () => {
      unsubParticipants();
      unsubTasks();
      unsubSubmissions();
    };
  }, []);

  // ---------------- STATE: MODALS & EDITORS ----------------
  const [showPartModal, setShowPartModal] = useState(false);
  const [editingPart, setEditingPart] = useState<Participant | null>(null);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [showReviewModal, setShowReviewModal] = useState<Submission | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  const [partSearch, setPartSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');
  const [subSearch, setSubSearch] = useState('');

  // CSV Bulk Import State
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkPreview, setBulkPreview] = useState<any[]>([]);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Status message hooks
  const [alertInfo, setAlertInfo] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const triggerAlert = (type: 'success' | 'error', text: string) => {
    setAlertInfo({ type, text });
    setTimeout(() => {
      setAlertInfo(null);
    }, 4000);
  };

  // ---------------- STATISTICS COMPILER ----------------
  const totalParticipants = participants.length;
  const activeParticipants = participants.filter(p => p.status === 'Active').length;
  const totalTasks = tasks.length;
  const totalSubmissions = submissions.length;
  
  const pendingReviews = submissions.filter(s => s.status === 'Pending Review').length;
  const verifiedTasks = submissions.filter(s => s.status === 'Verified').length;
  const needRevisionRequests = submissions.filter(s => s.status === 'Need Revision').length;
  const rejectedSubmissions = submissions.filter(s => s.status === 'Rejected').length;

  // ---------------- HANDLERS: PARTICIPANTS ----------------
  const handleSaveParticipant = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const fullName = formData.get('fullName') as string;
    const email = formData.get('email') as string;
    const mobileNumber = formData.get('mobileNumber') as string;
    const organization = formData.get('organization') as string;
    const courseName = formData.get('courseName') as string;
    const status = formData.get('status') as "Active" | "Inactive";

    if (!fullName || !email) {
      triggerAlert('error', "Full Name and Registered Email are mandatory.");
      return;
    }

    try {
      if (editingPart) {
        // Edit Mode
        await LMSService.updateParticipant(editingPart.id, {
          fullName,
          email: email.trim().toLowerCase(),
          mobileNumber,
          organization,
          courseName,
          status
        });
        triggerAlert('success', `Participant "${fullName}" updated successfully.`);
      } else {
        // Add Mode
        await LMSService.addParticipant({
          fullName,
          email: email.trim().toLowerCase(),
          mobileNumber,
          organization,
          courseName,
          enrollmentDate: new Date().toISOString(),
          status
        });
        triggerAlert('success', `Participant "${fullName}" created successfully.`);
      }
      setShowPartModal(false);
      setEditingPart(null);
    } catch (e: any) {
      triggerAlert('error', e.message || "Failed to save participant.");
    }
  };

  const handleDeleteParticipant = async (id: string, name: string) => {
    if (window.confirm(`Are you absolutely sure you want to delete participant ${name}?`)) {
      try {
        await LMSService.deleteParticipant(id);
        triggerAlert('success', `Participant deleted successfully.`);
      } catch (err) {
        triggerAlert('error', "Deletion failed.");
      }
    }
  };

  const toggleParticipantActive = async (id: string, current: "Active" | "Inactive") => {
    try {
      const targetStatus = current === 'Active' ? 'Inactive' : 'Active';
      await LMSService.updateParticipant(id, { status: targetStatus });
      triggerAlert('success', `Participant marked as ${targetStatus}.`);
    } catch (err) {
      triggerAlert('error', "Status change failed.");
    }
  };

  // ---------------- HANDLERS: TASKS ----------------
  const handleSaveTask = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const courseName = formData.get('courseName') as string;
    const day = parseInt(formData.get('day') as string || '0');
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const reflectionRequired = formData.get('reflectionRequired') as "Yes" | "No";
    const fileUploadRequired = formData.get('fileUploadRequired') as "Yes" | "No";
    
    // Process checked formats
    const fileTypes: string[] = [];
    ["PDF", "DOCX", "PPTX", "ZIP", "JPG", "JPEG", "PNG"].forEach(fmt => {
      if (formData.get(`file_type_${fmt}`)) fileTypes.push(fmt);
    });

    const maxFileSize = parseInt(formData.get('maxFileSize') as string || '20');
    const startDate = formData.get('startDate') as string;
    const submissionDeadline = formData.get('submissionDeadline') as string;
    const status = formData.get('status') as "Active" | "Inactive";

    if (!courseName || !title || !description || !startDate || !submissionDeadline) {
      triggerAlert('error', "Please complete all fields carefully.");
      return;
    }

    try {
      const payload = {
        courseName,
        day,
        title,
        description,
        reflectionRequired,
        fileUploadRequired,
        allowedFileTypes: fileTypes,
        maxFileSize,
        startDate,
        submissionDeadline,
        status
      };

      if (editingTask) {
        await LMSService.updateTask(editingTask.id, payload);
        triggerAlert('success', `Task updated successfully.`);
      } else {
        await LMSService.addTask(payload);
        triggerAlert('success', `New task card created successfully.`);
      }
      setShowTaskModal(false);
      setEditingTask(null);
    } catch (e: any) {
      triggerAlert('error', "Failed to save task.");
    }
  };

  const handleDeleteTask = async (id: string, title: string) => {
    if (window.confirm(`Are you sure you want to delete task cards for "${title}"?`)) {
      try {
        await LMSService.deleteTask(id);
        triggerAlert('success', "Task successfully retired.");
      } catch (err) {
        triggerAlert('error', "Retirement failed.");
      }
    }
  };

  const toggleTaskActive = async (id: string, current: "Active" | "Inactive") => {
    try {
      const nextStatus = current === 'Active' ? 'Inactive' : 'Active';
      await LMSService.updateTask(id, { status: nextStatus });
      triggerAlert('success', `Task switched to ${nextStatus}.`);
    } catch (err) {
      triggerAlert('error', "Adjustment failed.");
    }
  };

  // ---------------- HANDLERS: REVIEWS ----------------
  const handleReviewAction = async (status: "Verified" | "Need Revision" | "Rejected") => {
    if (!showReviewModal) return;

    if (status !== 'Verified' && !reviewComment.trim()) {
      alert("Please provide the justification comments for Request Revision or Rejection.");
      return;
    }

    try {
      await LMSService.reviewSubmission(showReviewModal.id, status, reviewComment.trim());
      triggerAlert('success', `Submission reviewed as: ${status}`);
      setShowReviewModal(null);
      setReviewComment('');
    } catch (err) {
      triggerAlert('error', "Review operation failed.");
    }
  };

  // ---------------- HANDLERS: BULK CSV IMPORT ----------------
  const parseBulkCsv = () => {
    setBulkError(null);
    if (!bulkCsvText.trim()) {
      setBulkError("CSV content box cannot be empty.");
      return;
    }

    const lines = bulkCsvText.split('\n');
    const results: any[] = [];
    
    // Headers detection
    // Expected comma separated: Full Name, Email, Mobile, Organization, Course Name
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const cols = line.split(',').map(s => s.replace(/^["']|["']$/g, '').trim());
      if (cols.length < 2) continue;

      // Skip common headers
      if (cols[0].toLowerCase() === 'full name' || cols[1].toLowerCase() === 'email') continue;

      results.push({
        fullName: cols[0],
        email: cols[1],
        mobileNumber: cols[2] || "N/A",
        organization: cols[3] || "FDP Participant",
        courseName: cols[4] || "Applied AI Core Course"
      });
    }

    if (results.length === 0) {
      setBulkError("Could not identify valid participant rows. Check columns format: Full Name, Email, Mobile, Organization, Course Name");
    } else {
      setBulkPreview(results);
    }
  };

  const executeBulkImport = async () => {
    if (bulkPreview.length === 0) return;
    try {
      await LMSService.bulkImportParticipants(bulkPreview);
      triggerAlert('success', `Successfully imported ${bulkPreview.length} new course participants!`);
      setShowBulkModal(false);
      setBulkPreview([]);
      setBulkCsvText('');
    } catch (e) {
      triggerAlert('error', "Failed importing participants.");
    }
  };

  // ---------------- REPORTS ENGINE & EXPORTS ----------------
  const handleExportCSV = () => {
    // Participant matrix: Name, Email, Org, Enrolled Course, Tasks Completed Rate, Total Submissions
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Participant Name,Email,Organization,Course Name,Status,Total Submissions,Verified Tasks,Last Update\n";

    participants.forEach(p => {
      const userSubs = submissions.filter(s => s.participantEmail.toLowerCase() === p.email.toLowerCase());
      const verified = userSubs.filter(s => s.status === 'Verified').length;
      const lastUpdate = userSubs.length > 0 ? new Date(userSubs[userSubs.length - 1].timestamp).toLocaleDateString() : "Never";
      
      const row = `"${p.fullName}","${p.email}","${p.organization}","${p.courseName}","${p.status}",${userSubs.length},${verified},"${lastUpdate}"`;
      csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Applied_AI_Participant_Progress_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerAlert('success', "CSV report downloaded successfully.");
  };

  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row font-sans text-gray-800 antialiased print:bg-white pr-0">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 py-6 px-4 print:hidden">
        <div className="flex items-center gap-3 px-3 mb-8">
          <div className="h-9 w-9 bg-indigo-500 rounded-lg text-white font-bold flex items-center justify-center">
            AI
          </div>
          <div>
            <h1 className="font-bold text-white leading-tight">Applied AI LMS</h1>
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Faculty Portal</span>
          </div>
        </div>

        {/* Pro User Credentials */}
        <div className="bg-slate-800/60 rounded-xl p-3 mb-6 border border-slate-700/50">
          <p className="text-xs text-slate-400 font-medium leading-none">Logged In As</p>
          <p className="text-sm font-semibold text-white mt-1.5 truncate" title={user?.fullName}>{user?.fullName}</p>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">{user?.email}</p>
        </div>

        {/* Sidebar Tabs Links */}
        <nav className="space-y-1.5 flex-1">
          <button
            onClick={() => setActiveTab('overview')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
              activeTab === 'overview' ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-3">
              <BarChart2 className="h-4 w-4" />
              Overview Stats
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          </button>

          <button
            onClick={() => setActiveTab('submissions')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
              activeTab === 'submissions' ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-3">
              <FileCheck className="h-4 w-4" />
              Submission Reviews
            </span>
            {pendingReviews > 0 && (
              <span className="bg-amber-500 text-slate-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                {pendingReviews}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('participants')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
              activeTab === 'participants' ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-3">
              <Users className="h-4 w-4" />
              Participant Database
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
              activeTab === 'tasks' ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-3">
              <BookOpen className="h-4 w-4" />
              Task Creator Matrix
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
              activeTab === 'reports' ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-3">
              <Download className="h-4 w-4" />
              Reports & Exports
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          </button>

          <button
            onClick={() => setActiveTab('certificates')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
              activeTab === 'certificates' ? "bg-indigo-600 text-white" : "hover:bg-slate-800 text-slate-300"
            }`}
          >
            <span className="flex items-center gap-3">
              <Award className="h-4 w-4" />
              Certificates Gateway
            </span>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          </button>
        </nav>

        {/* Footer actions */}
        <div className="pt-4 border-t border-slate-800 mt-auto">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <LogOut className="h-4 w-4 text-red-400" />
            Logout Securely
          </button>
        </div>
      </aside>

      {/* Main Container Area */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        
        {/* Connection status warning */}
        <div className="print:hidden">
          <StandaloneWarning isOffline={isOfflineMode} />
        </div>

        {/* Client Alerts display */}
        {alertInfo && (
          <div className="bg-slate-900 text-white p-3 text-center text-xs font-semibold flex items-center justify-center gap-2 tracking-wide animate-fade-in print:hidden">
            {alertInfo.type === 'success' ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-400" />
            )}
            <span>{alertInfo.text}</span>
          </div>
        )}

        {/* Scrollable Work stage */}
        <div className="p-6 md:p-8 max-w-7xl w-full mx-auto flex-1">
          
          {/* HEADER ROW */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-200 pb-5 mb-6 gap-4 print:mb-2 print:pb-2">
            <div>
              <div className="text-xs text-indigo-600 font-extrabold tracking-wider uppercase">Applied AI Course</div>
              <h2 className="text-2xl font-black text-gray-900 capitalize print:text-lg">
                {activeTab === 'overview' && "Course Analytics Overview"}
                {activeTab === 'submissions' && "Active Tasks Submissions Review"}
                {activeTab === 'participants' && "Registered Participant Database"}
                {activeTab === 'tasks' && "Course Syllabus Task Matrix"}
                {activeTab === 'reports' && "FDP Progress Reports Gate"}
                {activeTab === 'certificates' && "Automatic Credentials Generation"}
              </h2>
            </div>
            
            <div className="flex gap-2 print:hidden">
              {activeTab === 'participants' && (
                <>
                  <button
                    onClick={() => { setEditingPart(null); setShowPartModal(true); }}
                    className="bg-indigo-600 text-white px-3 py-2 rounded-xl text-xs font-bold hover:bg-indigo-700 transition flex items-center gap-1.5 shadow-sm shadow-indigo-100"
                  >
                    <UserPlus className="h-4 w-4" /> Add Participant
                  </button>
                  <button
                    onClick={() => { setBulkPreview([]); setBulkCsvText(''); setShowBulkModal(true); }}
                    className="bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-2 rounded-xl text-xs font-bold hover:bg-indigo-100 transition flex items-center gap-1.5"
                  >
                    <Upload className="h-4 w-4" /> Bulk Import
                  </button>
                </>
              )}

              {activeTab === 'tasks' && (
                <button
                  onClick={() => { setEditingTask(null); setShowTaskModal(true); }}
                  className="bg-indigo-600 text-white px-3 py-2 rounded-xl text-xs font-bold hover:bg-indigo-700 transition flex items-center gap-1.5 shadow-sm shadow-indigo-100"
                >
                  <Plus className="h-4 w-4" /> Create Task Card
                </button>
              )}

              {activeTab === 'reports' && (
                <button
                  onClick={handleExportCSV}
                  className="bg-indigo-600 text-white px-3 py-2 rounded-xl text-xs font-bold hover:bg-indigo-700 transition flex items-center gap-1.5"
                >
                  <Download className="h-4 w-4" /> Export Participant CSV
                </button>
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* TAB 1: OVERVIEW STATS MODULE */}
          {/* ========================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              
              {/* Statistic blocks container */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className="h-10 w-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center grow-0 shrink-0">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider block">Registrations</span>
                    <strong className="text-2xl font-black text-gray-900">{totalParticipants}</strong>
                    <span className="text-[10px] text-emerald-600 font-medium block">{activeParticipants} Active</span>
                  </div>
                </div>

                <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center grow-0 shrink-0">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider block">Total Tasks</span>
                    <strong className="text-2xl font-black text-gray-900">{totalTasks}</strong>
                    <span className="text-[10px] text-gray-500 block">Assigned in Courses</span>
                  </div>
                </div>

                <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className="h-10 w-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center grow-0 shrink-0">
                    <FileCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider block">Submissions</span>
                    <strong className="text-2xl font-black text-gray-900">{totalSubmissions}</strong>
                    <span className="text-[10px] text-orange-600 font-bold block">{pendingReviews} Pending Review</span>
                  </div>
                </div>

                <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className="h-10 w-10 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center grow-0 shrink-0">
                    <CheckCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider block">Verified Submissions</span>
                    <strong className="text-2xl font-black text-gray-900">{verifiedTasks}</strong>
                    <span className="text-[10px] text-gray-500 block">Accepted Outputs</span>
                  </div>
                </div>
              </div>

              {/* Secondary stats row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-4 border border-rose-100 bg-rose-50/10 rounded-xl flex items-center gap-3">
                  <XSquare className="h-5 w-5 text-rose-500" />
                  <div>
                    <span className="text-xs text-gray-500 font-medium block">Rejected Submissions</span>
                    <span className="text-lg font-extrabold text-rose-700">{rejectedSubmissions}</span>
                  </div>
                </div>

                <div className="bg-white p-4 border border-amber-100 bg-amber-50/10 rounded-xl flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <div>
                    <span className="text-xs text-gray-500 font-medium block">Revisions Requested</span>
                    <span className="text-lg font-extrabold text-amber-700">{needRevisionRequests}</span>
                  </div>
                </div>

                <div className="bg-white p-4 border border-indigo-100 bg-indigo-50/10 rounded-xl flex items-center gap-3">
                  <Clock className="h-5 w-5 text-indigo-500" />
                  <div>
                    <span className="text-xs text-gray-500 font-medium block">Task Delivery Status</span>
                    <span className="text-lg font-extrabold text-indigo-700">100% Online</span>
                  </div>
                </div>
              </div>

              {/* Course distribution bento box */}
              <div className="bg-white p-6 border border-gray-100 rounded-2xl shadow-sm">
                <h3 className="text-base font-bold text-gray-900 mb-4">Course Division Metrics</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-100">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Course Name</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Enrolled</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Active tasks</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Submitted</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Verified</th>
                        <th className="px-4 py-3 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Revisions Requested</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {Array.from(new Set(participants.map(p => p.courseName))).map(course => {
                        const total = participants.filter(p => p.courseName === course).length;
                        const courseT = tasks.filter(t => t.courseName === course).length;
                        // Find matching submissions
                        const courseEmails = participants.filter(p => p.courseName === course).map(p => p.email.toLowerCase());
                        const courseS = submissions.filter(s => courseEmails.includes(s.participantEmail.toLowerCase()));
                        const ver = courseS.filter(s => s.status === 'Verified').length;
                        const rev = courseS.filter(s => s.status === 'Need Revision').length;
                        
                        return (
                          <tr key={course} className="hover:bg-slate-50/50">
                            <td className="px-4 py-3 text-xs font-bold text-gray-900">{course || "Default Course Setup"}</td>
                            <td className="px-4 py-3 text-xs text-center font-medium text-gray-600">{total}</td>
                            <td className="px-4 py-3 text-xs text-center text-gray-500">{courseT}</td>
                            <td className="px-4 py-3 text-xs text-center text-gray-500 font-bold">{courseS.length}</td>
                            <td className="px-4 py-3 text-xs text-center text-emerald-600 font-bold">{ver}</td>
                            <td className="px-4 py-3 text-xs text-center text-amber-600 font-bold">{rev}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: SUBMISSIONS REVIEWS MODULE */}
          {/* ========================================================= */}
          {activeTab === 'submissions' && (
            <div className="space-y-6">
              
              {/* Search filter row */}
              <div className="bg-white p-4 border border-gray-100 rounded-xl flex items-center justify-between gap-4">
                <div className="relative flex-1">
                  <Search className="absolute inset-y-0 left-3 h-4 w-4 text-gray-400 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by participant name, email, or task ID..."
                    className="w-full bg-slate-50 border border-gray-200 pl-10 pr-4 py-2 text-xs rounded-lg focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    value={subSearch}
                    onChange={(e) => setSubSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Submissions list grid */}
              <div className="space-y-4">
                {submissions.filter(s => {
                  const term = subSearch.toLowerCase();
                  return s.participantName.toLowerCase().includes(term) || 
                         s.participantEmail.toLowerCase().includes(term) ||
                         s.taskId.toLowerCase().includes(term);
                }).length === 0 ? (
                  <div className="bg-white text-center py-12 border border-gray-100 rounded-2xl">
                    <p className="text-gray-400 font-medium text-sm">No task submissions received yet matching filter.</p>
                  </div>
                ) : (
                  submissions
                    .filter(s => {
                      const term = subSearch.toLowerCase();
                      return s.participantName.toLowerCase().includes(term) || 
                             s.participantEmail.toLowerCase().includes(term) ||
                             s.taskId.toLowerCase().includes(term);
                    })
                    .sort((a,b) => b.status === 'Pending Review' ? 1 : a.status === 'Pending Review' ? -1 : 0) // Pull Pending queries to top
                    .map(sub => {
                      const taskObj = tasks.find(t => t.id === sub.taskId);
                      
                      return (
                        <div key={sub.id} className="bg-white border border-gray-100 rounded-2xl shadow-sm p-6 space-y-4 hover:border-indigo-100 transition">
                          <div className="flex flex-col sm:flex-row justify-between items-start gap-3 border-b border-gray-100 pb-3">
                            <div>
                              <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                                {sub.participantName}
                                <span className="text-xs text-gray-400 font-normal">({sub.participantEmail})</span>
                              </h4>
                              <p className="text-xs text-slate-500 mt-1">
                                Task: <strong className="text-indigo-600 font-semibold">{taskObj?.title || sub.taskId}</strong> (Day {taskObj?.day || "N/A"})
                              </p>
                            </div>

                            <span className={`grow-0 text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider block ${
                              sub.status === 'Pending Review' ? "bg-amber-50 text-amber-800 border border-amber-200" :
                              sub.status === 'Verified' ? "bg-emerald-50 text-emerald-800 border border-emerald-200" :
                              sub.status === 'Need Revision' ? "bg-yellow-50 text-yellow-800 border border-yellow-200" :
                              "bg-rose-50 text-rose-800 border border-rose-250"
                            }`}>
                              {sub.status}
                            </span>
                          </div>

                          <div className="text-xs space-y-2">
                            <div>
                              <span className="text-gray-400 font-bold block mb-1 uppercase tracking-wider text-[9px]">Participant Reflection:</span>
                              <p className="bg-slate-50 text-slate-700 p-3 rounded-lg border border-slate-100 whitespace-pre-wrap leading-relaxed italic">
                                "{sub.reflection || "No written reflections attached."}"
                              </p>
                            </div>

                            {sub.fileUrl && (
                              <div className="flex items-center gap-2 bg-indigo-50/40 border border-indigo-100/40 p-2 rounded-lg">
                                <span className="text-[10px] text-indigo-700 font-bold uppercase tracking-wider">File Attached:</span>
                                <a 
                                  href={sub.fileUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="text-xs text-indigo-600 font-bold underline truncate hover:text-indigo-800"
                                >
                                  {sub.fileName || "Download Attached Artifact"}
                                </a>
                              </div>
                            )}

                            {sub.adminComments && (
                              <div className="bg-amber-50/50 p-2 border border-amber-100 rounded-lg">
                                <span className="text-[10px] text-amber-700 font-bold uppercase block">Previous Revision Notes:</span>
                                <p className="text-amber-800 font-medium text-xs italic">"{sub.adminComments}"</p>
                              </div>
                            )}
                          </div>

                          {/* Control Row */}
                          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                            <span className="text-[10px] text-gray-400 self-center mr-auto">
                              Submitted: {new Date(sub.timestamp).toLocaleString()}
                            </span>
                            
                            <button
                              onClick={() => { setReviewComment(sub.adminComments || ''); setShowReviewModal(sub); }}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-1.5 px-3.5 rounded-lg transition"
                            >
                              Review & Action
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: PARTICIPANTS DATABASE MODULE */}
          {/* ========================================================= */}
          {activeTab === 'participants' && (
            <div className="space-y-6">
              
              {/* Dynamic Search controls */}
              <div className="bg-white p-4 border border-gray-100 rounded-xl flex flex-col sm:flex-row gap-4 justify-between items-stretch">
                <div className="relative flex-1">
                  <Search className="absolute inset-y-0 left-3 h-4 w-4 text-gray-400 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by full name, organization, course name or email..."
                    className="w-full bg-slate-50 border border-gray-200 pl-10 pr-4 py-2 text-xs rounded-lg focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    value={partSearch}
                    onChange={(e) => setPartSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Participants inventory table */}
              <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-100">
                    <thead>
                      <tr className="bg-gray-50 text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                        <th className="px-6 py-3.5 text-left">Participant Details</th>
                        <th className="px-6 py-3.5 text-left">Organization Info & Course</th>
                        <th className="px-6 py-3.5 text-left">Enrollment Date</th>
                        <th className="px-6 py-3.5 text-center">Status</th>
                        <th className="px-6 py-3.5 text-right">Actions Operations</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {participants.filter(p => {
                        const s = partSearch.toLowerCase();
                        return p.fullName.toLowerCase().includes(s) ||
                               p.email.toLowerCase().includes(s) ||
                               p.organization.toLowerCase().includes(s) ||
                               p.courseName.toLowerCase().includes(s);
                      }).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-10 text-center text-gray-400">
                            No registered participants found in database.
                          </td>
                        </tr>
                      ) : (
                        participants
                          .filter(p => {
                            const s = partSearch.toLowerCase();
                            return p.fullName.toLowerCase().includes(s) ||
                                   p.email.toLowerCase().includes(s) ||
                                   p.organization.toLowerCase().includes(s) ||
                                   p.courseName.toLowerCase().includes(s);
                          })
                          .map(part => (
                            <tr key={part.id} className="hover:bg-slate-50/40">
                              <td className="px-6 py-4">
                                <div className="font-bold text-gray-900 text-sm">{part.fullName}</div>
                                <div className="text-gray-500 font-medium font-mono text-[11px] mt-0.5">{part.email}</div>
                                <div className="text-gray-400 text-[10px] mt-0.5">Mob: {part.mobileNumber}</div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="text-gray-800 font-medium">{part.organization}</div>
                                <span className="inline-block bg-indigo-50 border border-indigo-100 text-indigo-700 font-semibold px-2 py-0.5 rounded text-[10px] mt-1">
                                  {part.courseName}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-gray-400 font-mono text-[11px]">
                                {new Date(part.enrollmentDate).toLocaleDateString()}
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button
                                  onClick={() => toggleParticipantActive(part.id, part.status)}
                                  className={`px-2.5 py-1 text-[10px] font-extrabold rounded-full uppercase tracking-wider border ${
                                    part.status === 'Active' 
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                      : "bg-gray-100 text-gray-700 border-gray-200"
                                  }`}
                                  title="Click to toggle status"
                                >
                                  {part.status}
                                </button>
                              </td>
                              <td className="px-6 py-4 text-right space-x-2">
                                <button
                                  onClick={() => { setEditingPart(part); setShowPartModal(true); }}
                                  className="text-indigo-600 hover:text-indigo-900 font-extrabold inline-block"
                                  title="Edit Participant"
                                >
                                  <Edit className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteParticipant(part.id, part.fullName)}
                                  className="text-red-600 hover:text-red-900 font-extrabold inline-block"
                                  title="Delete Participant"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: TASK MATRIX CREATOR */}
          {/* ========================================================= */}
          {activeTab === 'tasks' && (
            <div className="space-y-6">
              
              {/* Filter task titles */}
              <div className="relative max-w-md">
                <Search className="absolute inset-y-0 left-3 h-4 w-4 text-gray-400 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter task cards by title or course name..."
                  className="w-full bg-slate-50 border border-gray-200 pl-10 pr-4 py-2 text-xs rounded-lg focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                />
              </div>

              {/* Tasks display matrix */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {tasks.filter(t => {
                  const s = taskSearch.toLowerCase();
                  return t.title.toLowerCase().includes(s) || t.courseName.toLowerCase().includes(s);
                }).length === 0 ? (
                  <div className="md:col-span-2 bg-white border border-gray-100 py-12 rounded-2xl text-center">
                    <p className="text-gray-400 font-semibold text-sm">No task cards defined for courses yet.</p>
                  </div>
                ) : (
                  tasks.filter(t => {
                    const s = taskSearch.toLowerCase();
                    return t.title.toLowerCase().includes(s) || t.courseName.toLowerCase().includes(s);
                  }).map(task => (
                    <div key={task.id} className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 flex flex-col justify-between hover:border-indigo-150 transition">
                      
                      <div className="space-y-3">
                        <div className="flex justify-between items-start gap-3">
                          <span className="bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded text-[10px]">
                            {task.courseName}
                          </span>
                          
                          <button
                            onClick={() => toggleTaskActive(task.id, task.status)}
                            className={`px-2 py-0.5 text-[9px] font-extrabold rounded-full uppercase tracking-wider block border ${
                              task.status === 'Active' 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                : "bg-gray-100 text-gray-500 border-gray-200"
                            }`}
                          >
                            {task.status}
                          </button>
                        </div>

                        <div>
                          <span className="text-xs text-indigo-500 font-extrabold tracking-wider block">Day {task.day} Category Task</span>
                          <h3 className="font-bold text-gray-900 text-base mt-0.5">{task.title}</h3>
                        </div>

                        <p className="text-xs text-gray-500 whitespace-pre-wrap leading-relaxed">
                          {task.description}
                        </p>

                        {/* File upload rules */}
                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-500">
                          <div>
                            <strong>Reflection required:</strong> {task.reflectionRequired}
                          </div>
                          <div>
                            <strong>File upload:</strong> {task.fileUploadRequired === 'Yes' ? 'Yes' : 'No'}
                          </div>
                          {task.fileUploadRequired === 'Yes' && (
                            <>
                              <div>
                                <strong>Types:</strong> {task.allowedFileTypes.join(', ') || 'Any'}
                              </div>
                              <div>
                                <strong>Max Size:</strong> {task.maxFileSize}MB
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Meta dates and Actions */}
                      <div className="flex justify-between items-center border-t border-gray-100 pt-3.5 mt-5">
                        <div className="text-[10px] text-gray-400 space-y-0.5 font-mono">
                          <div>Starts: {new Date(task.startDate).toLocaleDateString()}</div>
                          <div>Deadline: {new Date(task.submissionDeadline).toLocaleDateString()}</div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => { setEditingTask(task); setShowTaskModal(true); }}
                            className="p-1 px-2.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-lg text-xs font-bold transition flex items-center gap-1"
                          >
                            <Edit className="h-3 w-3" /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task.id, task.title)}
                            className="p-1 px-2 text-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 rounded-lg text-xs font-bold transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: REPORTS & EXPORTS MODULE */}
          {/* ========================================================= */}
          {activeTab === 'reports' && (
            <div className="bg-white p-6 border border-gray-100 rounded-2xl shadow-sm space-y-6">
              
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 pb-4">
                <div>
                  <h3 className="font-extrabold text-gray-900 text-base">Bulk Courses Performance Directory</h3>
                  <p className="text-xs text-gray-500">Live progress compiled matrix of each registered participant on individual course tasks.</p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleExportCSV}
                    className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold px-3 py-1.5 rounded-lg transition"
                  >
                    <Download className="h-4 w-4" /> Download MS-Excel CSV
                  </button>
                  <button
                    onClick={handlePrintPDF}
                    className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold px-3 py-1.5 rounded-lg transition"
                  >
                    <Calendar className="h-4 w-4" /> Print PDF Report
                  </button>
                </div>
              </div>

              {/* Course analytical visual table details */}
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100 font-sans text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      <th className="px-4 py-3 text-left">Participant / Email</th>
                      <th className="px-4 py-3 text-left">Course Enrolled</th>
                      <th className="px-4 py-3 text-center">Submissions Ratio</th>
                      <th className="px-4 py-3 text-center">Verified</th>
                      <th className="px-4 py-3 text-center">Pending Check</th>
                      <th className="px-4 py-3 text-center">Completion %</th>
                      <th className="px-4 py-3 text-right">Last Submission Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {participants.map(p => {
                      const userSubs = submissions.filter(s => s.participantEmail.toLowerCase() === p.email.toLowerCase());
                      const totalC = tasks.filter(t => t.courseName === p.courseName).length;
                      
                      const verified = userSubs.filter(s => s.status === 'Verified').length;
                      const pending = userSubs.filter(s => s.status === 'Pending Review').length;
                      
                      const calcRatio = totalC > 0 ? Math.min(Math.round((verified / totalC) * 100), 100) : 0;
                      const lastDate = userSubs.length > 0 
                        ? new Date(userSubs[userSubs.length - 1].timestamp).toLocaleDateString() 
                        : "N/A";

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-slate-900">{p.fullName}</div>
                            <div className="text-slate-400 font-mono text-[10px] mt-0.5">{p.email}</div>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-500">{p.courseName}</td>
                          <td className="px-4 py-3.5 text-center font-bold text-slate-800">{userSubs.length} / {totalC}</td>
                          <td className="px-4 py-3.5 text-center text-emerald-600 font-extrabold">{verified}</td>
                          <td className="px-4 py-3.5 text-center text-amber-500 font-bold">{pending}</td>
                          <td className="px-4 py-3.5 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                              calcRatio === 100 ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                              calcRatio > 50 ? "bg-indigo-50 text-indigo-700 border border-indigo-200" :
                              "bg-gray-100 text-gray-600"
                            }`}>
                              {calcRatio}% Completed
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-400">{lastDate}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 6: CERTIFICATE GATEWAY MODULE */}
          {/* ========================================================= */}
          {activeTab === 'certificates' && (
            <div className="bg-white p-6 border border-gray-100 rounded-2xl shadow-sm space-y-6">
              <div>
                <h3 className="font-extrabold text-gray-900 text-base">Automatic Certificate Generation Engine</h3>
                <p className="text-xs text-slate-500 mt-1">Configure eligibility requirements for verified tasks to automatically generate secure certificates.</p>
              </div>

              <div className="bg-gradient-to-r from-indigo-550 to-indigo-600 bg-indigo-600 text-white p-6 rounded-2xl shadow-md space-y-4">
                <h4 className="font-black text-lg">Certificate Criteria Guidelines</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="bg-white/10 p-4 rounded-xl border border-white/15">
                    <h5 className="font-bold mb-1">Pass Ratio</h5>
                    <p className="text-white/80">Require minimum <strong className="text-white">75%</strong> verified submission tasks inside assigned course module.</p>
                  </div>
                  <div className="bg-white/10 p-4 rounded-xl border border-white/15">
                    <h5 className="font-bold mb-1">Revision Checking</h5>
                    <p className="text-white/80">Pending review and revision tasks are automatically filtered and disqualified until resolved.</p>
                  </div>
                  <div className="bg-white/10 p-4 rounded-xl border border-white/15">
                    <h5 className="font-bold mb-1">Dynamic PDF Template</h5>
                    <p className="text-white/80">Secure custom template utilizing candidate full name, organization, FDP date range, and unique verify seal.</p>
                  </div>
                </div>
              </div>

              {/* Eligibility Check Listing */}
              <div className="space-y-4">
                <h4 className="font-bold text-gray-900 text-sm">Participant Eligibility Matrix</h4>
                <div className="overflow-x-auto border border-gray-100 rounded-xl">
                  <table className="min-w-full divide-y divide-gray-100 text-xs">
                    <thead>
                      <tr className="bg-gray-50 text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                        <th className="px-4 py-2.5 text-left">Participant Name</th>
                        <th className="px-4 py-2.5 text-left">Course Enrolled</th>
                        <th className="px-4 py-2.5 text-center">Verified Tasks</th>
                        <th className="px-4 py-2.5 text-center">Required</th>
                        <th className="px-4 py-2.5 text-center">Eligible Rate %</th>
                        <th className="px-4 py-2.5 text-right">Credentials Lock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {participants.map(p => {
                        const verified = submissions.filter(s => s.participantEmail.toLowerCase() === p.email.toLowerCase() && s.status === 'Verified').length;
                        const totalC = tasks.filter(t => t.courseName === p.courseName).length;
                        const score = totalC > 0 ? Math.round((verified / totalC) * 100) : 0;
                        const eligible = score >= 75;

                        return (
                          <tr key={p.id} className="hover:bg-slate-50/50">
                            <td className="px-4 py-3 font-bold text-gray-950">{p.fullName}</td>
                            <td className="px-4 py-3 text-gray-500 font-semibold">{p.courseName}</td>
                            <td className="px-4 py-3 text-center font-bold text-gray-700">{verified}</td>
                            <td className="px-4 py-3 text-center text-gray-400">{totalC}</td>
                            <td className="px-4 py-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded font-bold ${
                                eligible ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                              }`}>
                                {score}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {eligible ? (
                                <button className="bg-emerald-600 text-white font-extrabold px-3 py-1 text-[10px] rounded-lg shadow-sm">
                                  Generate Certificate
                                </button>
                              ) : (
                                <span className="bg-gray-100 text-gray-400 font-bold px-3 py-1 text-[10px] rounded-lg">
                                  Not Eligible
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

        </div>
      </main>

      {/* ========================================================= */}
      {/* DIALOG MODAL: ADD / EDIT PARTICIPANT */}
      {/* ========================================================= */}
      {showPartModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-100">
            <div className="grid grid-cols-1">
              <div className="bg-slate-900 p-4 text-white flex justify-between items-center">
                <h3 className="font-extrabold text-sm">{editingPart ? 'Modify Participant Settings' : 'Enroll New Participant'}</h3>
                <button onClick={() => { setShowPartModal(false); setEditingPart(null); }} className="text-gray-400 hover:text-white transition">
                  <XSquare className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveParticipant} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Full Name *</label>
                    <input
                      type="text"
                      name="fullName"
                      required
                      placeholder="e.g. Dr. Ramesh Babu"
                      className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      defaultValue={editingPart?.fullName || ''}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Email Address (Registered) *</label>
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="ramesh@university.edu"
                      className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      defaultValue={editingPart?.email || ''}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Mobile Number</label>
                    <input
                      type="text"
                      name="mobileNumber"
                      placeholder="e.g. 9845012345"
                      className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      defaultValue={editingPart?.mobileNumber || ''}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Institution/Organization</label>
                    <input
                      type="text"
                      name="organization"
                      placeholder="IIT Bombay, NIT, etc."
                      className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      defaultValue={editingPart?.organization || ''}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Course Assignment</label>
                  <select
                    name="courseName"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingPart?.courseName || 'Applied AI Core Course'}
                  >
                    <option value="Applied AI Core Course">Applied AI Core Course</option>
                    <option value="Generative AI for Educators">Generative AI for Educators</option>
                    <option value="AI-Assisted Educational Frameworks">AI-Assisted Educational Frameworks</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Account Activation Status</label>
                  <select
                    name="status"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingPart?.status || 'Active'}
                  >
                    <option value="Active">Active Account (Allowed to Log In)</option>
                    <option value="Inactive">Deactivated Account (Log In Barred)</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => { setShowPartModal(false); setEditingPart(null); }}
                    className="bg-gray-150 hover:bg-gray-200 text-gray-650 text-xs px-4 py-2 rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-4 py-2 rounded-lg font-bold"
                  >
                    Save Changes
                  </button>
                </div>

              </form>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DIALOG MODAL: ADD / EDIT COURSE TASK CARD */}
      {/* ========================================================= */}
      {showTaskModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto border border-gray-100">
            <div className="bg-slate-900 p-4 text-white flex justify-between items-center sticky top-0">
              <h3 className="font-extrabold text-sm">{editingTask ? 'Edit Syllabus Task Specifications' : 'Draft New Course Task Card'}</h3>
              <button onClick={() => { setShowTaskModal(false); setEditingTask(null); }} className="text-gray-400 hover:text-white transition">
                <XSquare className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Assign Course Module *</label>
                  <select
                    name="courseName"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingTask?.courseName || 'Applied AI Core Course'}
                  >
                    <option value="Applied AI Core Course">Applied AI Core Course</option>
                    <option value="Generative AI for Educators">Generative AI for Educators</option>
                    <option value="AI-Assisted Educational Frameworks">AI-Assisted Educational Frameworks</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Day Identifier (e.g. Day 1, Day 2) *</label>
                  <input
                    type="number"
                    name="day"
                    required
                    min="0"
                    placeholder="Day Number"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingTask?.day || 1}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Task Title Name *</label>
                <input
                  type="text"
                  name="title"
                  required
                  placeholder="e.g. Prompt Engineering Hands-on Exercises"
                  className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  defaultValue={editingTask?.title || ''}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Task Deliverables Description *</label>
                <textarea
                  name="description"
                  required
                  rows={4}
                  placeholder="Define task deliverables, objectives, allowed configurations and requirements..."
                  className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  defaultValue={editingTask?.description || ''}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Self Reflection Area Required</label>
                  <select
                    name="reflectionRequired"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700"
                    defaultValue={editingTask?.reflectionRequired || 'Yes'}
                  >
                    <option value="Yes">Yes (Needs Written Notes)</option>
                    <option value="No">No (Optional Text)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">File Artifact Upload Required</label>
                  <select
                    name="fileUploadRequired"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700"
                    defaultValue={editingTask?.fileUploadRequired || 'Yes'}
                  >
                    <option value="Yes">Yes (Document upload needed)</option>
                    <option value="No">No (Text-only submission sufficient)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-500">Allowed File Extension Formats</label>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-600">
                  {["PDF", "DOCX", "PPTX", "ZIP", "JPG", "JPEG", "PNG"].map(fmt => (
                    <label key={fmt} className="flex items-center gap-1 cursor-pointer font-medium">
                      <input 
                        type="checkbox" 
                        name={`file_type_${fmt}`} 
                        defaultChecked={editingTask?.allowedFileTypes.includes(fmt) ?? true}
                      />
                      {fmt}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Max File Attachment Size (MB)</label>
                  <input
                    type="number"
                    name="maxFileSize"
                    min="1"
                    max="50"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingTask?.maxFileSize || 20}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Task Starting Date *</label>
                  <input
                    type="date"
                    name="startDate"
                    required
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingTask?.startDate || ''}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Submission Deadline Date *</label>
                  <input
                    type="date"
                    name="submissionDeadline"
                    required
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    defaultValue={editingTask?.submissionDeadline || ''}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Initial Task Publishing Status</label>
                <select
                  name="status"
                  className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  defaultValue={editingTask?.status || 'Active'}
                >
                  <option value="Active">Active (Publish immediately to participants)</option>
                  <option value="Inactive">Inactive (Hold as draft)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => { setShowTaskModal(false); setEditingTask(null); }}
                  className="bg-gray-150 hover:bg-gray-200 text-gray-650 text-xs px-4 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-4 py-2 rounded-lg font-bold"
                >
                  Publish Task Card
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DIALOG MODAL: BULK CSV IMPORT PARTICIPANTS */}
      {/* ========================================================= */}
      {showBulkModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-gray-100">
            <div className="bg-slate-900 p-4 text-white flex justify-between items-center sticky top-0">
              <h3 className="font-extrabold text-sm">Bulk Import Course Participants via CSV</h3>
              <button onClick={() => { setShowBulkModal(false); setBulkPreview([]); }} className="text-gray-400 hover:text-white transition">
                <XSquare className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-500 leading-normal">
                Paste raw comma-separated values (CSV) lines representing participants. Columns should be arranged strictly in the following order:
                <br />
                <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono font-bold mt-1.5 inline-block text-[11px]">
                  Full Name, Email Address, Mobile Number, Organization, Course Name
                </code>
              </p>

              <div>
                <textarea
                  className="w-full h-40 bg-slate-50 border border-gray-200 p-3 rounded-xl font-mono text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  placeholder="Dr. Ramesh Babu,ramesh@uni.edu,9845012345,NIT Trichy,Applied AI Core Course&#10;Prof. Anjali Sen,anjali@college.in,9900112233,IISc,Generative AI for Educators"
                  value={bulkCsvText}
                  onChange={(e) => setBulkCsvText(e.target.value)}
                />
              </div>

              {bulkError && (
                <div className="text-xs font-bold text-red-600 py-2">
                  ⚠️ Error: {bulkError}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={parseBulkCsv}
                  className="bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-lg hover:bg-slate-900 transition flex items-center gap-1"
                >
                  <Search className="h-3.5 w-3.5" /> Parse & Generate Preview Table
                </button>
              </div>

              {/* Rendering parsed rows grid */}
              {bulkPreview.length > 0 && (
                <div className="space-y-2 pt-4 border-t border-gray-100">
                  <h4 className="text-xs font-bold text-gray-750">Parsed Records Preview ({bulkPreview.length} found)</h4>
                  <div className="overflow-x-auto max-h-40 border border-slate-100 rounded-lg">
                    <table className="min-w-full divide-y divide-gray-100 text-[11px] text-gray-600">
                      <thead className="bg-slate-50 font-bold sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Full Name</th>
                          <th className="px-3 py-2 text-left">Email</th>
                          <th className="px-3 py-2 text-left">Org</th>
                          <th className="px-3 py-2 text-left">Course Assign</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {bulkPreview.map((item, id) => (
                          <tr key={id} className="hover:bg-slate-50">
                            <td className="px-3 py-1.5 font-bold text-slate-800">{item.fullName}</td>
                            <td className="px-3 py-1.5 font-mono">{item.email}</td>
                            <td className="px-3 py-1.5 truncate max-w-[120px]">{item.organization}</td>
                            <td className="px-3 py-1.5 text-indigo-600 font-medium">{item.courseName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                <button
                  onClick={() => { setShowBulkModal(false); setBulkPreview([]); }}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-650 text-xs px-4 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={executeBulkImport}
                  disabled={bulkPreview.length === 0}
                  className="bg-indigo-650 bg-indigo-600 disabled:opacity-40 hover:bg-indigo-750 text-white text-xs px-4 py-2 rounded-lg font-bold transition"
                >
                  Execute Bulk Import
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DIALOG MODAL: SUBMISSION REVIEW SHEET */}
      {/* ========================================================= */}
      {showReviewModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in print:hidden">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-100">
            <div className="bg-slate-900 p-4 text-white flex justify-between items-center">
              <h3 className="font-extrabold text-sm">Reviewing Submission ID: {showReviewModal.id}</h3>
              <button onClick={() => { setShowReviewModal(null); setReviewComment(''); }} className="text-gray-400 hover:text-white transition">
                <XSquare className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold block mb-1">Feedback Comments / Revision Notes *</span>
                <textarea
                  rows={4}
                  required
                  placeholder="Required for Revision Requests or Rejections, explaining feedback..."
                  className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-gray-100">
                <button
                  onClick={() => handleReviewAction('Rejected')}
                  className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold py-2 px-3 rounded-lg transition"
                >
                  Reject Item
                </button>
                <button
                  onClick={() => handleReviewAction('Need Revision')}
                  className="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-xs font-bold py-2 px-3 rounded-lg transition"
                >
                  Request Revision
                </button>
                <button
                  onClick={() => handleReviewAction('Verified')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-3 rounded-lg transition"
                >
                  Verify Submission
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
