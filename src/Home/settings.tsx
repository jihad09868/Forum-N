import React from 'react';

const Settings: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="interaction-overlay active" style={{ zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={onClose}>
      <div className="delete-confirmation animate-slow-pop" style={{ width: '90%', maxWidth: '400px', padding: '24px', borderRadius: '16px', background: 'var(--bg-card)', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
        <h2 className="text-blast-anim" style={{ fontSize: '20px', marginBottom: '16px', color: 'var(--text-primary)' }}>Settings</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>This is the Settings window.</p>
        <button 
          className="ctx-btn cancel" 
          onClick={onClose} 
          style={{ width: '100%', padding: '12px', borderRadius: '8px', background: 'var(--bg-card-hover)', border: 'none', fontWeight: 600, cursor: 'pointer', color: 'var(--text-primary)' }}
        >
          Close
        </button>
      </div>
    </div>
  );
};

export default Settings;
