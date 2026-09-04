import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';
import StatusBadge from '../../components/common/StatusBadge';

export default function IssueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  const [newNote, setNewNote] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const timelineRef = useRef(null);

  useEffect(() => {
    fetchIssue();
  }, [id]);

  useEffect(() => {
    if (timelineRef.current) {
      timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    }
  }, [issue?.notes]);

  const fetchIssue = async () => {
    try {
      const { data } = await api.get(`/issues/${id}`);
      setIssue(data?.data?.issue || data?.issue || data);
    } catch (err) {
      setError('Failed to load issue details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setSendingNote(true);
    try {
      const { data } = await api.post(`/issues/${id}/notes`, { textNote: newNote.trim() });
      const updatedIssue = data?.data?.issue || data?.issue || data;
      setIssue(updatedIssue);
      setNewNote('');
    } catch (err) {
      console.error('Failed to send note:', err);
    } finally {
      setSendingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas text-on-background">
        <AppHeader variant="subpage" title="Issue Details" onMenuClick={() => setSidebarOpen(true)} />
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex items-center justify-center p-12">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (error || !issue) {
    return (
      <div className="min-h-screen bg-canvas text-on-background">
        <AppHeader variant="subpage" title="Issue Details" onMenuClick={() => setSidebarOpen(true)} />
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="p-container-padding text-center text-error mt-8">{error || 'Issue not found'}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-on-background flex flex-col font-sans">
      <AppHeader variant="subpage" title="Issue Details" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <main className="flex-1 flex flex-col md:flex-row max-w-7xl mx-auto w-full md:p-6 gap-6 h-[calc(100vh-64px)] overflow-hidden">
        
        {/* Left side: Details */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-surface-container-lowest md:rounded-3xl md:border border-outline-variant shadow-sm space-y-6">
          <div>
            <div className="flex items-start justify-between gap-4 mb-2">
              <h1 className="text-headline-sm font-semibold">{issue.title}</h1>
              <StatusBadge status={issue.status} />
            </div>
            <p className="text-sm text-on-surface-variant flex items-center gap-1 mb-4">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }}>category</span>
              {issue.category}
            </p>
          </div>

          <div>
            <h2 className="text-label-lg font-semibold mb-2">Description</h2>
            <p className="text-body-md text-on-surface whitespace-pre-wrap">{issue.description}</p>
          </div>

          {(issue.mediaUrl || (issue.mediaUrls && issue.mediaUrls.length > 0)) && (
            <div>
              <h2 className="text-label-lg font-semibold mb-2">Evidence</h2>
              <div className="grid grid-cols-2 gap-2">
                {issue.mediaUrls && issue.mediaUrls.length > 0 ? (
                  issue.mediaUrls.map((url, i) => (
                    issue.mediaType === 'video' ? (
                      <video key={i} src={url} controls className="w-full rounded-lg" />
                    ) : (
                      <img key={i} src={url} alt={`Evidence ${i}`} className="w-full rounded-lg object-cover" />
                    )
                  ))
                ) : (
                  issue.mediaType === 'video' ? (
                    <video src={issue.mediaUrl} controls className="w-full rounded-lg" />
                  ) : (
                    <img src={issue.mediaUrl} alt="Evidence" className="w-full rounded-lg object-cover" />
                  )
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right side: Chat / Timeline */}
        <div className="flex-1 flex flex-col bg-surface-container-lowest md:rounded-3xl md:border border-outline-variant shadow-sm h-full max-h-full">
          <div className="p-4 border-b border-outline-variant bg-surface-bright md:rounded-t-3xl">
            <h2 className="text-headline-sm font-semibold">Updates & Chat</h2>
          </div>
          
          <div ref={timelineRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {issue.notes?.length === 0 ? (
              <p className="text-center text-on-surface-variant text-sm mt-4">No updates yet.</p>
            ) : (
              issue.notes?.map((note, index) => {
                const isMe = note.authorName === user?.name || note.authorName === user?.fullName;
                const time = new Date(note.timestamp || note.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                
                return (
                  <div key={index} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl p-3 ${
                      isMe 
                        ? 'bg-primary text-on-primary rounded-tr-sm' 
                        : 'bg-surface-container-high text-on-surface rounded-tl-sm'
                    }`}>
                      <div className="flex justify-between items-baseline gap-3 mb-1">
                        <span className={`text-xs font-bold ${isMe ? 'text-primary-container' : 'text-primary'}`}>
                          {isMe ? 'You' : `[${note.authorRole || 'System'}] ${note.authorName}`}
                        </span>
                        <span className="text-[10px] opacity-70">{time}</span>
                      </div>
                      <p className="text-sm wrap-break-word whitespace-pre-wrap">{note.textNote || note.content}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSendNote} className="p-3 border-t border-outline-variant bg-surface-bright flex gap-2 md:rounded-b-3xl">
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 rounded-full border border-outline-variant bg-surface px-4 py-2 text-sm focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sendingNote || !newNote.trim()}
              className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center disabled:opacity-50 transition-colors"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>send</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
