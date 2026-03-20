import { useState, useEffect } from 'react';
import Home from './Home/home';
import Login from './Login/login';

function App() {
  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    return sessionStorage.getItem('forum_currentUser');
  });

  const [activeUsers, setActiveUsers] = useState<string[]>([]);

  useEffect(() => {
    const fetchActive = () => {
      try {
        return JSON.parse(localStorage.getItem('forum_global_active') || '[]');
      } catch(e) { return []; }
    };
    
    setActiveUsers(fetchActive());

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'forum_global_active') {
        setActiveUsers(fetchActive());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (currentUser) {
      const active = JSON.parse(localStorage.getItem('forum_global_active') || '[]');
      if (!active.includes(currentUser)) {
        active.push(currentUser);
        localStorage.setItem('forum_global_active', JSON.stringify(active));
        setActiveUsers(active);
      }
    }
  }, [currentUser]);

  useEffect(() => {
    const handleUnload = () => {
      if (currentUser) {
        const active = JSON.parse(localStorage.getItem('forum_global_active') || '[]');
        const filtered = active.filter((u: string) => u !== currentUser);
        localStorage.setItem('forum_global_active', JSON.stringify(filtered));
        const typing = JSON.parse(localStorage.getItem('forum_typing') || '[]');
        const filteredTyping = typing.filter((u: string) => u !== currentUser);
        localStorage.setItem('forum_typing', JSON.stringify(filteredTyping));
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [currentUser]);

  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    window.onpopstate = () => {
      window.history.forward();
    };
  }, [currentUser]);

  const handleLogin = (username: string) => {
    setCurrentUser(username);
    sessionStorage.setItem('forum_currentUser', username);
  };

  const handleLogout = () => {
    if (currentUser) {
      const active = JSON.parse(localStorage.getItem('forum_global_active') || '[]');
      const filtered = active.filter((u: string) => u !== currentUser);
      localStorage.setItem('forum_global_active', JSON.stringify(filtered));
      setActiveUsers(filtered);
      const typing = JSON.parse(localStorage.getItem('forum_typing') || '[]');
      const filteredTyping = typing.filter((u: string) => u !== currentUser);
      localStorage.setItem('forum_typing', JSON.stringify(filteredTyping));
    }
    setCurrentUser(null);
    sessionStorage.removeItem('forum_currentUser');
  };

  return (
    <>
      {!currentUser ? (
        <Login onLogin={handleLogin} activeUsers={activeUsers} />
      ) : (
        <Home 
          currentUser={currentUser} 
          activeUsers={activeUsers} 
          onLogout={handleLogout} 
        />
      )}
    </>
  );
}

export default App;
