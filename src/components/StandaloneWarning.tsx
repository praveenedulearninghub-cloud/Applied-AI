import React, { useState } from 'react';
import { Info, X, CheckCircle } from 'lucide-react';

interface StandaloneWarningProps {
  isOffline: boolean;
}

export const StandaloneWarning: React.FC<StandaloneWarningProps> = ({ isOffline }) => {
  const [closed, setClosed] = useState(false);

  if (closed) return null;

  return (
    <div className={`p-3 relative flex items-center justify-between gap-4 border-b text-xs transition duration-200 ${
      isOffline 
        ? "bg-amber-50 border-amber-200 text-amber-800" 
        : "bg-emerald-50 border-emerald-200 text-emerald-800"
    }`}>
      <div className="flex items-center gap-2">
        {isOffline ? (
          <Info className="h-4 w-4 text-amber-600 shrink-0" />
        ) : (
          <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
        )}
        <span>
          {isOffline ? (
            <>
              <strong>System Status: Standalone Sandbox.</strong> All tasks, submissions, and participant operations are managed via browser storage. To connect to Cloud Firestore, accept the Firebase terms in the developer workspace.
            </>
          ) : (
            <>
              <strong>System Status: Live Cloud Sync.</strong> Connected to Firebase Auth for login resolution, Firestore for task data management, and Cloud Storage for submitted artifacts.
            </>
          )}
        </span>
      </div>
      <button 
        onClick={() => setClosed(true)}
        className="text-gray-400 hover:text-gray-600 transition p-1 rounded-full hover:bg-black/5"
        title="Dismiss message"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
