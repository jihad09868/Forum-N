import React from 'react';

interface ActiveProps {
  onUserClick: (username: string) => void;
  users: string[];
  currentUser?: string;
  typingUsers?: string[];
}

const Active: React.FC<ActiveProps> = ({ onUserClick, users, currentUser, typingUsers = [] }) => {
  // Combine passed users, then deduplicate
  const combined = Array.from(new Set([...users, currentUser].filter((u): u is string => !!u)));
  
  // Sort users so currentUser is first
  const sortedUsers = combined.sort((a, b) => {
    if (a === currentUser) return -1;
    if (b === currentUser) return 1;
    return a.localeCompare(b);
  });

  return (
    <div className="active-floating-container">
      <div className="active-header-wrap">
        <div className="active-header">ACTIVE :</div>
        <div className="active-header-line"></div>
      </div>
      <div 
        id="active-list-scroller"
        className="active-floating-list" 
        style={{ 
          paddingRight: '6px',
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
        }}
      >
        {sortedUsers.map((name, index) => (
          <div 
            key={name} 
            className="active-floating-item" 
            onClick={() => {
              if (name !== currentUser) {
                onUserClick(name);
              }
            }}
            style={{ 
              cursor: name === currentUser ? 'default' : 'pointer',
              color: '#8c7b6b', /* Explicit button brown color */
              fontSize: '13px',
              fontWeight: 600,
              padding: '8px 0',
              display: 'flex',
              alignItems: 'center',
              width: '100%',
              textAlign: 'left',
              minHeight: '32px', /* Forces rows to have enough room */
              visibility: 'visible',
              opacity: 1
            }}
          >
            <span style={{ color: '#8c7b6b', fontSize: '11px', marginRight: '8px', opacity: 0.8, minWidth: '18px' }}>{index + 1}.</span> 
            <span style={{ display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
              <span>{name === currentUser ? `${name} (You)` : name}</span>
              {typingUsers.includes(name) && (
                <span style={{ marginLeft: '4px', opacity: 0.9, color: '#8b5a2b', fontWeight: 700, fontSize: '11.5px', display: 'inline-flex', alignItems: 'center' }}>
                   is typing<span className="anim-dots" style={{ width: '12px', marginLeft: '2px' }} />
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
      
      {/* Scrollbar CSS specifically for this container */}
      <style>{`
        .active-floating-list::-webkit-scrollbar {
          width: 4px;
          display: ${sortedUsers.length > 5 ? 'block' : 'none'};
        }
        .active-floating-list::-webkit-scrollbar-thumb {
          background-color: rgba(0, 0, 0, 0.2);
          border-radius: 20px;
        }
        .active-floating-list::-webkit-scrollbar-track {
          background: transparent;
        }
      `}</style>
    </div>
  );
};

export default Active;
