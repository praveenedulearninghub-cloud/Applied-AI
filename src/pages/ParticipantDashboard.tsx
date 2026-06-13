import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { LMSService } from '../services/lmsService';
import { Task, Submission } from '../types';
import { StandaloneWarning } from '../components/StandaloneWarning';
import { 
  BookOpen, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  HelpCircle, 
  XSquare, 
  UploadCloud, 
  FileText, 
  LogOut, 
  Send,
  Sparkles
} from 'lucide-react';

export const ParticipantDashboard: React.FC = () => {
  const { user, logout, isOfflineMode } = useAuth();
  const navigate = useNavigate();

  // Route security guard
  useEffect(() => {
    if (!user) {
      navigate('/');
    } else if (user.role !== 'participant') {
      navigate('/admin');
    }
  }, [user, navigate]);

  // Reactive data arrays
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Local interaction states
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [reflectionText, setReflectionText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  
  const [localLoading, setLocalLoading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Subscribe to real-time sync
  useEffect(() => {
    const unsubTasks = LMSService.subscribeTasks(setTasks);
    const unsubSubmissions = LMSService.subscribeSubmissions(setSubmissions);

    return () => {
      unsubTasks();
      unsubSubmissions();
    };
  }, []);

  const triggerFeedback = (type: 'success' | 'error', text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => {
      setFeedbackMsg(null);
    }, 5000);
  };

  // ---------------- CORE BUSINESS CRITERIA FILTERING ----------------
  // Rule: Display ONLY tasks where:
  // participant.courseName == task.courseName AND task.status == Active AND currentDate >= task.startDate
  const participantCourse = user?.courseName || '';
  const nowStr = new Date().toISOString().split('T')[0];

  const filteredTasks = tasks.filter(task => {
    const isSameCourse = task.courseName === participantCourse;
    const isActive = task.status === 'Active';
    const isStarted = nowStr >= task.startDate;
    return isSameCourse && isActive && isStarted;
  });

  // Submission helpers
  const getSubForTask = (taskId: string) => {
    return submissions.find(s => s.taskId === taskId && s.participantEmail.toLowerCase() === user?.email.toLowerCase());
  };

  // ---------------- HANDLERS ----------------
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, task: Task) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      
      // Validate format
      const extension = file.name.split('.').pop()?.toUpperCase() || '';
      if (task.allowedFileTypes.length > 0 && !task.allowedFileTypes.includes(extension)) {
        triggerFeedback('error', `Invalid file type. Allowed formats: ${task.allowedFileTypes.join(', ')}`);
        e.target.value = ''; // Clean input
        return;
      }

      // Validate size
      if (file.size > task.maxFileSize * 1024 * 1024) {
        triggerFeedback('error', `File exceeds maximum allowed size of ${task.maxFileSize}MB.`);
        e.target.value = ''; // Clean input
        return;
      }

      setUploadedFile(file);
    }
  };

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !user) return;

    // Checks if file is required and not present
    if (selectedTask.fileUploadRequired === 'Yes' && !uploadedFile) {
      triggerFeedback('error', "Please select a required document to upload.");
      return;
    }

    if (selectedTask.reflectionRequired === 'Yes' && !reflectionText.trim()) {
      triggerFeedback('error', "Self-reflection comment is mandatory for this task.");
      return;
    }

    setLocalLoading(true);
    setFeedbackMsg(null);

    try {
      await LMSService.submitTask(
        user.email,
        user.fullName,
        selectedTask.id,
        reflectionText.trim(),
        uploadedFile
      );
      
      triggerFeedback('success', "Task successfully submitted for revision!");
      // Reset UI states
      setSelectedTask(null);
      setReflectionText('');
      setUploadedFile(null);
    } catch (err: any) {
      triggerFeedback('error', err.message || "Failed to submit task. Please retry.");
    } finally {
      setLocalLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-800 antialiased pb-12">
      
      {/* Upper Navigation Navbar */}
      <header className="bg-slate-900 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 bg-indigo-500 rounded-xl flex items-center justify-center font-black shadow-sm">
              AI
            </div>
            <div>
              <h1 className="font-extrabold text-sm sm:text-base tracking-wide leading-none">Applied AI LMS</h1>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5 block">Course Workspace</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:block text-right">
              <p className="text-xs text-slate-400 font-semibold uppercase leading-none">Registered Account</p>
              <h2 className="text-sm font-bold text-slate-100 mt-1">{user?.fullName}</h2>
            </div>
            
            <button
              onClick={logout}
              className="bg-slate-800 hover:bg-slate-700/60 transition p-2 text-slate-300 hover:text-white rounded-xl flex items-center gap-1.5 text-xs font-semibold"
            >
              <LogOut className="h-4 w-4 text-rose-500" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Connection warning */}
      <StandaloneWarning isOffline={isOfflineMode} />

      {/* Alert details bar */}
      {feedbackMsg && (
        <div className="bg-slate-950 text-white py-3.5 px-4 text-center text-xs font-bold flex items-center justify-center gap-2">
          {feedbackMsg.type === 'success' ? (
            <span className="text-emerald-400">✓ {feedbackMsg.text}</span>
          ) : (
            <span className="text-rose-400">⚠️ {feedbackMsg.text}</span>
          )}
        </div>
      )}

      {/* Primary Area Container */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-8 flex-1">
        
        {/* Banner Welcome Message */}
        <div className="bg-white border border-gray-100 p-6 rounded-2xl shadow-sm mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
              Welcome, {user?.fullName}!
              <Sparkles className="h-4 w-4 text-indigo-500 shrink-0" />
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Course module assigned: <strong className="text-indigo-600 font-semibold">{participantCourse}</strong>
            </p>
          </div>

          <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-100/50 text-xs text-indigo-800">
            <strong>Submissions Done:</strong> {submissions.filter(s => s.participantEmail.toLowerCase() === user?.email.toLowerCase()).length} tasks completed
          </div>
        </div>

        {/* Assigned Syllabus Grid */}
        <div className="space-y-4">
          <div className="border-b border-gray-200 pb-2 mb-4">
            <h4 className="font-extrabold text-sm uppercase tracking-wider text-slate-400">Assigned Tasks Syllabus</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTasks.length === 0 ? (
              <div className="bg-white border border-gray-100 col-span-full text-center py-12 rounded-2xl">
                <HelpCircle className="h-12 w-12 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-500 font-semibold text-sm">No active tasks assigned to your course calendar study yet.</p>
                <p className="text-xs text-slate-400 mt-1">New tasks will automatically sync on starting dates. Please coordinate with administrators.</p>
              </div>
            ) : (
              filteredTasks.map(task => {
                const subObj = getSubForTask(task.id);
                const subStatus = subObj ? subObj.status : "Not Submitted";
                
                // Color Codes
                let badgeClass = "bg-gray-100 text-gray-600 border border-gray-200";
                if (subStatus === 'Pending Review') badgeClass = "bg-orange-50 text-orange-700 border border-orange-200 animate-pulse";
                if (subStatus === 'Need Revision') badgeClass = "bg-yellow-50 text-yellow-700 border border-yellow-250";
                if (subStatus === 'Verified') badgeClass = "bg-emerald-50 text-emerald-700 border border-emerald-250";
                if (subStatus === 'Rejected') badgeClass = "bg-rose-50 text-rose-700 border border-rose-250";

                // Allow submissions rules: Not Submitted, Need Revision, Rejected
                const canSubmit = subStatus === 'Not Submitted' || subStatus === 'Need Revision' || subStatus === 'Rejected';

                return (
                  <div key={task.id} className="bg-white border border-gray-150 rounded-2xl p-6 shadow-sm flex flex-col justify-between hover:border-indigo-100 transition shadow-indigo-50/20">
                    <div className="space-y-3">
                      
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-[10px] text-indigo-700 font-extrabold tracking-wider uppercase">Day {task.day} Module Assignment</span>
                        <span className={`text-[9px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider uppercase ${badgeClass}`}>
                          {subStatus}
                        </span>
                      </div>

                      <h4 className="font-bold text-gray-900 text-sm">{task.title}</h4>
                      <p className="text-xs text-slate-500 leading-relaxed whitespace-pre-wrap">{task.description}</p>

                      {/* Instructions panel */}
                      <div className="text-[10px] bg-slate-50/50 p-2.5 rounded-lg text-slate-500 space-y-1 border border-slate-100">
                        <div>
                          <strong>Reflection Text:</strong> {task.reflectionRequired === 'Yes' ? 'Mandatory' : 'Optional'}
                        </div>
                        <div>
                          <strong>Attachments:</strong> {task.fileUploadRequired === 'Yes' ? `Mandatory (${task.allowedFileTypes.join(', ')})` : 'None required'}
                        </div>
                        {task.fileUploadRequired === 'Yes' && (
                          <div>
                            <strong>Allowed Max Size:</strong> {task.maxFileSize}MB
                          </div>
                        )}
                        <div className="text-rose-600 font-bold">
                          Submission Deadline: {new Date(task.submissionDeadline).toLocaleDateString()}
                        </div>
                      </div>

                      {/* Admin evaluation feedback comments */}
                      {subObj && subObj.adminComments && (
                        <div className="bg-yellow-50 border border-yellow-200 p-2.5 rounded-xl text-xs">
                          <strong className="text-yellow-800 text-[10px] uppercase tracking-wider block">Faculty Feedback Remarks:</strong>
                          <p className="text-slate-800 mt-1 italic font-medium">"{subObj.adminComments}"</p>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 border-t border-gray-100 pt-4 flex flex-col gap-2">
                      {canSubmit ? (
                        <button
                          onClick={() => { setSelectedTask(task); setReflectionText(subObj?.reflection || ''); setUploadedFile(null); }}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2 px-4 rounded-xl transition w-full text-center"
                        >
                          {subStatus === 'Not Submitted' ? "Assemble Submission" : "Assemble Revision Submission"}
                        </button>
                      ) : (
                        <div className="text-center py-1.5 bg-gray-50 rounded-xl text-xs text-gray-400 font-medium">
                          No further actions needed.
                        </div>
                      )}
                    </div>

                  </div>
                );
              })
            )}
          </div>
        </div>

      </main>

      {/* ========================================================= */}
      {/* DIALOG MODAL: ASSEMBLE TASK SUBMISSION */}
      {/* ========================================================= */}
      {selectedTask && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-150">
            
            <div className="bg-slate-900 p-4 text-white flex justify-between items-center sticky top-0">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-black tracking-widest block">Submitting Day {selectedTask.day}</span>
                <h3 className="font-extrabold text-sm">{selectedTask.title}</h3>
              </div>
              <button onClick={() => { setSelectedTask(null); setReflectionText(''); setUploadedFile(null); }} className="text-gray-400 hover:text-white transition">
                <XSquare className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleTaskSubmit} className="p-6 space-y-4">
              
              {selectedTask.reflectionRequired === 'Yes' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">Self-Reflection Notes *</label>
                  <textarea
                    rows={4}
                    required
                    maxLength={1000}
                    placeholder="Enter what you have learned from this exercise hands-on task..."
                    className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    value={reflectionText}
                    onChange={(e) => setReflectionText(e.target.value)}
                  />
                  <span className="text-[10px] text-gray-400 text-right block mt-1">Max 1000 characters description.</span>
                </div>
              )}

              {selectedTask.fileUploadRequired === 'Yes' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">Upload Submission Artifact Document *</label>
                  
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center cursor-pointer hover:border-indigo-400 transition hover:bg-slate-50/50 relative">
                    <input 
                      type="file" 
                      required={selectedTask.fileUploadRequired === 'Yes' && !uploadedFile}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      onChange={(e) => handleFileChange(e, selectedTask)}
                    />
                    
                    <div className="space-y-2">
                      <UploadCloud className="h-8 w-8 text-indigo-500 mx-auto" />
                      <div className="text-xs font-bold text-slate-700">
                        {uploadedFile ? uploadedFile.name : "Drag-and-drop or click to browse files"}
                      </div>
                      <div className="text-[10px] text-slate-400 leading-normal">
                        Supports: {selectedTask.allowedFileTypes.join(', ')} (Max {selectedTask.maxFileSize}MB)
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => { setSelectedTask(null); setReflectionText(''); setUploadedFile(null); }}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-650 text-xs px-4 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={localLoading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-4 py-2 rounded-lg font-bold flex items-center gap-1.5 transition"
                >
                  {localLoading ? (
                    <>Submitting Document...</>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" /> Submit For Review
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
};
