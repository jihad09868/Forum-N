import React, { useState } from 'react';
import './login.css';

interface LoginProps {
  onLogin: (username: string) => void;
  activeUsers: string[];
}

const Login: React.FC<LoginProps> = ({ onLogin, activeUsers }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  
  const [btnState, setBtnState] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [isFadingOut, setIsFadingOut] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (btnState !== 'idle') return;

    setErrorMsg('');
    const trimmedUser = username.trim();

    // Validations
    if (trimmedUser.length < 4) {
      setErrorMsg('Username must be at least 4 characters');
      return;
    }

    // Basic anti-XSS and SQLi logic
    const unsafePattern = /[<>"'%;()&+\\]/i;
    if (unsafePattern.test(trimmedUser) || unsafePattern.test(password)) {
      setErrorMsg('Invalid characters not allowed');
      return;
    }

    if (activeUsers.includes(trimmedUser)) {
      setErrorMsg('Name already in use by active member');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('Password must be at least 4 characters');
      return;
    }

    setBtnState('submitting');
    
    // Fake network delay for spinner as requested: 3.5s
    setTimeout(() => {
      setBtnState('success');
      
      // Delay to show tick mark successfully
      setTimeout(() => {
        setIsFadingOut(true);
        // Delay to allow fade out transition to finish
        setTimeout(() => {
          onLogin(trimmedUser);
        }, 400); 
      }, 600);
      
    }, 3500); 
  };

  return (
    <div className={`login-container ${isFadingOut ? 'fade-out' : ''}`}>
      <div className="login-bg-pattern" />
      
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-title">Forum N</div>
        
        {errorMsg && <div className="login-error">{errorMsg}</div>}

        <div className="input-float">
          <input
            id="l-user"
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder=" " 
            disabled={btnState !== 'idle'}
            maxLength={16}
          />
          <label htmlFor="l-user">Username</label>
        </div>

        <div className="input-float">
          <input
            id="l-pass"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder=" " 
            disabled={btnState !== 'idle'}
          />
          <label htmlFor="l-pass">Password</label>
        </div>

        <button 
          className={`login-submit-btn ${btnState !== 'idle' ? btnState : ''}`} 
          type="submit"
          disabled={btnState !== 'idle'}
        >
          <span className={`login-btn-text ${btnState === 'submitting' ? 'text-blast' : ''}`}>
            {btnState === 'success' ? '' : 'Submit'}
          </span>

          {btnState === 'submitting' && (
            <div className="custom-loader-wrapper">
              <div className="custom-loader">
                <span></span><span></span><span></span><span></span>
                <span></span><span></span><span></span><span></span>
                <span></span><span></span><span></span><span></span>
              </div>
            </div>
          )}

          {btnState === 'success' && (
            <div className="login-success-tick">
              <svg width="34" height="34" viewBox="0 0 52 52" fill="none">
                <path className="tick-path" d="M14 27l8 8 16-16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          )}
        </button>
      </form>
    </div>
  );
};

export default Login;
