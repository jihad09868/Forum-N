import React, { useState, useEffect } from 'react';

/**
 * Interface for the message items stored in activity
 */
interface ActivityMsg {
  id: string;
  text?: string;
  media?: { type: 'image' | 'video'; url: string; name?: string };
  timestamp: string | Date;
  reactions?: Record<string, string[]>;
  deletedAt: string | Date;
}

interface ActivityProps {
  onClose: () => void;
  currentUser: string;
}

const Activity: React.FC<ActivityProps> = ({ onClose, currentUser }) => {
  const [items, setItems] = useState<ActivityMsg[]>([]);

  useEffect(() => {
    // Load per-user private activity store
    const key = `forum_activity_${currentUser}`;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      // Show latest deletions first
      setItems([...saved].reverse());
    } catch(e) {
      setItems([]);
    }
  }, [currentUser]);

  const clearHistory = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Delete all activity history permanently?')) {
        localStorage.removeItem(`forum_activity_${currentUser}`);
        setItems([]);
    }
  };

  return (
    <div className="interaction-overlay active" style={{ zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={onClose}>
      <div className="delete-confirmation animate-slow-pop" 
           style={{ 
             width: '95%', 
             maxWidth: '460px', 
             maxHeight: '82vh', 
             padding: '0', 
             borderRadius: '24px', 
             background: 'var(--bg-primary)', 
             overflow: 'hidden', 
             display: 'flex', 
             flexDirection: 'column',
             boxShadow: 'var(--shadow-lg), 0 0 0 1px var(--border-soft)'
           }} 
           onClick={e => e.stopPropagation()}>
        
        {/* Header section */}
        <header style={{ 
          padding: '24px 20px 18px', 
          borderBottom: '1px solid var(--border-soft)', 
          background: 'var(--bg-card)', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'flex-start' 
        }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--accent)', letterSpacing: '-0.02em' }}>Activity Log</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
                Private to <span style={{ color: 'var(--text-secondary)' }}>@{currentUser}</span>
              </span>
              <span style={{ width: '3px', height: '3px', borderRadius: '50%', background: 'var(--text-muted)' }} />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>{items.length} records</span>
            </div>
          </div>
          <button 
            onClick={clearHistory} 
            style={{ 
              background: 'rgba(211, 47, 47, 0.08)', 
              border: 'none', 
              color: '#d32f2f', 
              padding: '6px 12px', 
              borderRadius: '8px', 
              fontSize: '11px', 
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'background 0.2s'
            }}
          >
            Clear Log
          </button>
        </header>

        {/* List of deleted items */}
        <div style={{ 
          flex: 1, 
          overflowY: 'auto', 
          padding: '20px',
          background: 'var(--bg-primary)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }} className="active-floating-list">
          
          {items.length === 0 ? (
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              padding: '60px 0', 
              color: 'var(--text-muted)',
              textAlign: 'center'
            }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ opacity: 0.3, marginBottom: '12px' }}>
                <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" />
              </svg>
              <p style={{ fontSize: '14px', fontWeight: 500 }}>No deleted activity yet.</p>
              <p style={{ fontSize: '12px', marginTop: '4px', opacity: 0.7 }}>Messages you "Delete for Everyone" will appear here.</p>
            </div>
          ) : (
            items.map((item, i) => (
              <div 
                key={item.id || i} 
                className="animate-slow-pop"
                style={{ 
                  background: 'var(--bg-card)', 
                  borderRadius: '16px', 
                  padding: '16px', 
                  border: '1px solid var(--border-soft)', 
                  boxShadow: 'var(--shadow-sm)',
                  position: 'relative',
                  animationDelay: `${i * 0.05}s`
                }}
              >
                {/* Media Preview if exists */}
                {item.media && (
                  <div style={{ 
                    marginBottom: '12px', 
                    borderRadius: '12px', 
                    overflow: 'hidden', 
                    background: '#000',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }}>
                    {item.media.type === 'video' ? (
                      <video src={item.media.url} controls style={{ width: '100%', maxHeight: '220px', display: 'block' }} />
                    ) : (
                      <img src={item.media.url} style={{ width: '100%', maxHeight: '260px', objectFit: 'contain', display: 'block' }} alt="deleted" />
                    )}
                  </div>
                )}

                {/* Message Text content */}
                {item.text && (
                  <div style={{ 
                    fontSize: '14px', 
                    color: 'var(--text-primary)', 
                    lineHeight: '1.6',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    marginBottom: '10px',
                    padding: item.media ? '0 4px' : '0'
                  }}>
                    {item.text}
                  </div>
                )}

                {/* Reaction summaries */}
                {item.reactions && Object.keys(item.reactions).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                    {Object.entries(item.reactions).map(([emoji, users]) => (
                      <div key={emoji} style={{ 
                        fontSize: '11px', 
                        background: 'var(--bg-secondary)', 
                        padding: '3px 8px', 
                        borderRadius: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: 'var(--text-secondary)',
                        fontWeight: 600
                      }}>
                        <span>{emoji}</span>
                        <span>{users.length}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Timestamp & Status */}
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  paddingTop: '10px', 
                  borderTop: '1px solid var(--border-soft)',
                  marginTop: '4px'
                }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 500 }}>
                    Sent: {new Date(item.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </div>
                  <div style={{ 
                    fontSize: '10px', 
                    color: '#d32f2f', 
                    fontWeight: 700, 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '4px',
                    background: 'rgba(211, 47, 47, 0.05)',
                    padding: '2px 8px',
                    borderRadius: '100px'
                  }}>
                    <span>DELETE FOR EVERYONE</span>
                  </div>
                </div>
              </div>
            )
          ))}
        </div>

        {/* Sticky Done Button */}
        <footer style={{ 
          padding: '16px 20px', 
          borderTop: '1px solid var(--border-soft)', 
          background: 'var(--bg-card)',
          boxShadow: '0 -4px 12px rgba(0,0,0,0.02)'
        }}>
             <button 
                className="ctx-btn" 
                onClick={onClose} 
                style={{ 
                  width: '100%', 
                  textAlign: 'center', 
                  borderRadius: '100px', 
                  background: 'var(--accent)', 
                  color: 'white',
                  height: '48px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '15px'
                }}
             >
               Done
             </button>
        </footer>
      </div>
      
      {/* Local scrollbar style fix for Activity only */}
      <style>{`
        .active-floating-list::-webkit-scrollbar { width: 4px; }
        .active-floating-list::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default Activity;
