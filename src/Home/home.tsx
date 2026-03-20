import React, { useState, useRef, useEffect, useCallback } from 'react';
import Bubble, { type MessageStatus, type MediaAttachment } from './bubble';
import Active from './active';
import InputBox from './inputbox';
import Settings from './settings';
import Activity from './Activity';
import './home.css';

export type DeleteType = 'for-me' | 'for-everyone';

interface Message {
  id: string;
  text?: string;
  media?: MediaAttachment;
  sender: string;
  isOwnMessage: boolean;
  timestamp: Date;
  status: MessageStatus;
  isDeleted?: boolean;
  isDeletedForEveryone?: boolean;
  replyTo?: { text?: string; media?: MediaAttachment; sender: string };
  reactions?: Record<string, string[]>;
}

const AVAILABLE_REACTIONS = ['❤️', '😆', '😮', '😢', '😠', '👍'];

// No demo messages

interface HomeProps {
  currentUser: string;
  activeUsers: string[];
  onLogout: () => void;
}

const Home: React.FC<HomeProps> = ({ currentUser, activeUsers, onLogout }) => {
  const loadMessages = () => {
    try {
      const saved = localStorage.getItem('forum_messages');
      if (saved) return JSON.parse(saved).map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
    } catch(e) {}
    return [];
  };

  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [isChatLoading, setIsChatLoading] = useState(true);

  const updateMessages = (updater: React.SetStateAction<Message[]>) => {
    setMessages(prev => {
      const newMsgs = typeof updater === 'function' ? (updater as any)(prev) : updater;
      localStorage.setItem('forum_messages', JSON.stringify(newMsgs));
      return newMsgs;
    });
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // Interactive states
  const [longPressedMessage, setLongPressedMessage] = useState<{ id: string, rect: DOMRect, isOwn: boolean } | null>(null);
  const [shortClickedMessage, setShortClickedMessage] = useState<{ id: string, rect: DOMRect, isOwn: boolean } | null>(null);
  const [emojiBarOpen, setEmojiBarOpen] = useState(false);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showCopiedToast, setShowCopiedToast] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTransition, setDeleteTransition] = useState(false);
  const [pendingDeleteMsgId, setPendingDeleteMsgId] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [reactionViewerMsgId, setReactionViewerMsgId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('forum_typing') || '[]'); } catch(e) { return []; }
  });
  
  const [showSettings, setShowSettings] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  
  const [mediaPreview, setMediaPreview] = useState<{ url: string, type: 'image' | 'video' | 'text', content?: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputBoxRef = useRef<any>(null);

  useEffect(() => {
    const loadTimer = setTimeout(() => {
      setIsChatLoading(false);
    }, 3500); 
    return () => clearTimeout(loadTimer);
  }, []);

  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current && !isChatLoading) {
      messagesEndRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [isChatLoading]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Network Storage Event Syncs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'forum_messages' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setMessages(parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })));
        } catch(e) {}
      }
      if (e.key === 'forum_typing' && e.newValue) {
        try { setTypingUsers(JSON.parse(e.newValue)); } catch(e) {}
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Sync seen status if someone else wrote the last message
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.sender !== currentUser && lastMsg.status === 'sent') {
      const newMsgs = [...messages];
      newMsgs[newMsgs.length - 1] = { ...newMsgs[newMsgs.length - 1], status: 'seen' as const };
      updateMessages(newMsgs);
    }
  }, [messages, currentUser]);

  const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2);
  const handleSend = useCallback((text: string, atts: any[]) => {
    if (isSending) return;
    setIsSending(true);

    const replyData = replyingTo ? { text: replyingTo.text, media: replyingTo.media, sender: replyingTo.sender } : undefined;

    updateMessages(prev => {
      let updatedList = [...prev];
      updatedList = updatedList.map(msg => msg.isOwnMessage ? { ...msg, status: 'seen' as const } : msg);

      
      const now = new Date();
      if (atts.length > 0) {
        atts.forEach((att, index) => {
          const isLastAtt = index === atts.length - 1;
          const combinedText = att.type === 'text' ? (att.content + (isLastAtt && text ? '\n' + text : '')) : (isLastAtt && text ? text : undefined);
          
          updatedList.push({
            id: generateId(),
            media: att.type !== 'text' ? { type: att.type, url: att.url || '' } : undefined,
            text: combinedText,
            sender: currentUser,
            isOwnMessage: true,
            timestamp: now,
            status: 'sent',
            replyTo: isLastAtt ? replyData : undefined
          });
        });
      } else if (text) {
        updatedList.push({
          id: generateId(),
          text: text,
          sender: currentUser,
          isOwnMessage: true,
          timestamp: now,
          status: 'sent',
          replyTo: replyData
        });
      }

      return updatedList;
    });

    setReplyingTo(null);
    setIsTyping(false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    setTimeout(() => setIsSending(false), 200);
  }, [isSending, replyingTo, currentUser]);

  const handleTypingStart = () => {
    if (!isTyping) {
      setIsTyping(true);
      const t = JSON.parse(localStorage.getItem('forum_typing') || '[]');
      if (!t.includes(currentUser)) {
        t.push(currentUser);
        localStorage.setItem('forum_typing', JSON.stringify(t));
        setTypingUsers(t);
      }
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      const t = JSON.parse(localStorage.getItem('forum_typing') || '[]');
      const filtered = t.filter((u:string) => u !== currentUser);
      localStorage.setItem('forum_typing', JSON.stringify(filtered));
      setTypingUsers(filtered);
    }, 1500);
  };


  const activeOptionsMsg = longPressedMessage ? messages.find(m => m.id === longPressedMessage.id) : null;
  const activeEmojiMsg = shortClickedMessage ? messages.find(m => m.id === shortClickedMessage.id) : null;
  const reactionsViewerMessage = reactionViewerMsgId ? messages.find(m => m.id === reactionViewerMsgId) : null;

  const handleReact = (emoji: string) => {
    if (!activeEmojiMsg || activeEmojiMsg.isDeletedForEveryone) return;
    updateMessages(prev => prev.map(msg => {
      if (msg.id !== activeEmojiMsg.id) return msg;
      
      const newReacts = msg.reactions ? { ...msg.reactions } : {};
      const hadThisEmoji = newReacts[emoji] && newReacts[emoji].includes(currentUser);
      
      for (const key of Object.keys(newReacts)) {
        newReacts[key] = newReacts[key].filter(u => u !== currentUser);
      }
      
      if (!hadThisEmoji) {
        if (!newReacts[emoji]) newReacts[emoji] = [];
        newReacts[emoji].push(currentUser);
      }

      for (const key of Object.keys(newReacts)) {
        if (newReacts[key].length === 0) delete newReacts[key];
      }
      return { ...msg, reactions: newReacts };
    }));
    closeInteraction();
  };

  const closeInteraction = () => {
    setLongPressedMessage(null);
    setShortClickedMessage(null);
    setShowDeleteConfirm(false);
    setDeleteTransition(false);
    setPendingDeleteMsgId(null);
  };

  const handleDelete = (type: DeleteType) => {
    const targetId = pendingDeleteMsgId || (activeOptionsMsg ? activeOptionsMsg.id : null);
    if (!targetId) return;

    if (type === 'for-everyone') {
      const msgToArchive = messages.find(m => m.id === targetId);
      if (msgToArchive && msgToArchive.sender === currentUser) {
        const activityKey = `forum_activity_${currentUser}`;
        const archive = JSON.parse(localStorage.getItem(activityKey) || '[]');
        archive.push({
           ...msgToArchive,
           deletedAt: new Date()
        });
        localStorage.setItem(activityKey, JSON.stringify(archive));
      }
    }

    updateMessages(prev => prev.map(msg => {
      if (msg.id !== targetId) return msg;
      if (type === 'for-everyone') {
        return { ...msg, isDeletedForEveryone: true, text: '', media: undefined, reactions: undefined, replyTo: undefined };
      }
      return { ...msg, isDeleted: true };
    }));
    closeInteraction();
  };

  const handleRemoveOwnReaction = (msgId: string, emoji: string) => {
    updateMessages(prev => prev.map(msg => {
      if (msg.id !== msgId || !msg.reactions || !msg.reactions[emoji]) return msg;
      const newReacts = { ...msg.reactions };
      newReacts[emoji] = newReacts[emoji].filter(u => u !== currentUser);
      if (newReacts[emoji].length === 0) delete newReacts[emoji];
      return { ...msg, reactions: newReacts };
    }));
    
    setTimeout(() => {
      updateMessages(currentMessages => {
        const updatedMsg = currentMessages.find(m => m.id === msgId);
        if (updatedMsg && updatedMsg.reactions) {
          const remaining = Object.values(updatedMsg.reactions).flat();
          if (remaining.length === 0) setReactionViewerMsgId(null);
        } else {
          setReactionViewerMsgId(null);
        }
        return currentMessages;
      });
    }, 0);
  };




  const handleCopy = () => {
    if (!activeOptionsMsg || !activeOptionsMsg.text) return;
    try { navigator.clipboard.writeText(activeOptionsMsg.text); } catch { /* ignore */ }
    setCopiedMsgId(activeOptionsMsg.id);
    setShowCopiedToast(true);
    closeInteraction();
    setTimeout(() => {
      setCopiedMsgId(null);
      setShowCopiedToast(false);
    }, 1800);
  };

  const handleReplyAction = () => {
    if (activeOptionsMsg) {
      setReplyingTo(activeOptionsMsg);
    }
    closeInteraction();
  };

  const handleSwipeReply = (id: string) => {
    const swipedMsg = messages.find(m => m.id === id);
    if (swipedMsg) {
      setReplyingTo(swipedMsg);
    }
  };

  const performLogoutChain = () => {
    setIsLoggingOut(true);
    setTimeout(() => {
      onLogout();
    }, 2000);
  };

  const toggleMenu = () => setMenuOpen(prev => !prev);
  const chatMessages = messages.filter(msg => !msg.isDeleted);

  let optStyles: React.CSSProperties = {};
  if (longPressedMessage) {
    const topAlign = longPressedMessage.rect.bottom + 10;
    const screenBottomBoundary = window.innerHeight - 180;
    if (topAlign > screenBottomBoundary) {
      optStyles = { top: `${Math.max(60, longPressedMessage.rect.top - 160)}px`, left: '20px' };
    } else {
      optStyles = { top: `${topAlign}px`, left: '20px' };
    }
  }

  let emojiStyles: React.CSSProperties = {};
  if (shortClickedMessage) {
    // Position ABOVE the message bubble
    const emojiBarHeight = 52;
    const padding = 8;
    let topPos = shortClickedMessage.rect.top - emojiBarHeight - padding;
    // If going above viewport, push it below the bubble instead
    if (topPos < 10) {
      topPos = shortClickedMessage.rect.bottom + padding;
    }
    // Clamp to stay within screen
    topPos = Math.max(10, Math.min(topPos, window.innerHeight - emojiBarHeight - 10));
    // Center horizontally relative to bubble, but clamp within screen
    const bubbleCenterX = shortClickedMessage.rect.left + shortClickedMessage.rect.width / 2;
    const halfBarWidth = 150;
    let leftPos = bubbleCenterX - halfBarWidth;
    leftPos = Math.max(10, Math.min(leftPos, window.innerWidth - halfBarWidth * 2 - 10));
    emojiStyles = { top: `${topPos}px`, left: `${leftPos}px` };
  }

  // SKELETON FULL SCREEN LOGIC
  if (isChatLoading) {
    return (
      <div className="chat-app fade-in-smooth">
        <header className="chat-header">
           <div className="skel-bubble" style={{ width: 44, height: 44, borderRadius: '50%' }}></div>
        </header>

        <div className="chat-container-split" style={{ pointerEvents: 'none' }}>
          <main className="chat-main">
            <div className="chat-skeleton-container" style={{ paddingBottom: 60 }}>
              <div className="skel-bubble other" style={{ animationDelay: '0.1s' }}></div>
              <div className="skel-bubble other" style={{ animationDelay: '0.2s', width: 260 }}></div>
              <div className="skel-bubble user long" style={{ animationDelay: '0.3s' }}></div>
              <div className="skel-bubble user" style={{ animationDelay: '0.4s', width: 140 }}></div>
              <div className="skel-bubble other" style={{ animationDelay: '0.5s' }}></div>
            </div>
          </main>
          
          <div className="active-floating-container">
            <div className="active-header">ACTIVE :</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '8px', textAlign: 'center', margin: '2px 0 6px 0', opacity: 0.4 }}>- - - - -</div>
            <div className="active-floating-list">
              <div className="skel-bubble" style={{ width: 60, height: 12, marginBottom: 8, borderRadius: 4 }}></div>
              <div className="skel-bubble" style={{ width: 80, height: 16, marginBottom: 4, borderRadius: 4 }}></div>
              <div className="skel-bubble" style={{ width: 70, height: 16, marginBottom: 4, borderRadius: 4 }}></div>
              <div className="skel-bubble" style={{ width: 90, height: 16, marginBottom: 4, borderRadius: 4 }}></div>
            </div>
          </div>
        </div>

        <footer className="chat-footer">
          <div className="skel-bubble" style={{ width: '100%', height: 50, borderRadius: 24, padding: 0 }}></div>
        </footer>
      </div>
    );
  }

  return (
    <div className="chat-app fade-in-smooth" onClick={() => { setShortClickedMessage(null); }}>
      <div className="chat-bg-pattern" />

      <div style={{ position: 'absolute', top: '12px', right: '14px', zIndex: 120 }}>
        <button 
          className="upload-btn profile-btn" 
          onClick={(e) => { e.stopPropagation(); toggleMenu(); }}
          style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'transparent', border: 'none', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        </button>
        {menuOpen && (
          <>
            <div style={{position: 'fixed', inset: 0, zIndex: 90}} onClick={() => setMenuOpen(false)} />
            <div className="account-menu-dropdown animate-slow-pop" style={{ position: 'absolute', top: '44px', right: '0', zIndex: 101, background: 'var(--bg-card)', minWidth: '180px', borderRadius: '12px', boxShadow: 'var(--shadow-md)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
              <div className="drop-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                <span>{currentUser}</span>
              </div>
              <div className="drop-item" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); setShowSettings(true); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                <span>Settings</span>
              </div>
              <div className="drop-item" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); setShowActivity(true); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><polyline points="23 20 23 14 17 14"></polyline><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path></svg>
                <span>Activity</span>
              </div>
              <div className="drop-item" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); setShowLogoutConfirm(true); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                <span>Log out</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Logout Confirmation Modal Overlay */}
      {showLogoutConfirm && (
        <div className="interaction-overlay active" style={{ zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="delete-confirmation" style={{ width: 320, padding: '24px', textAlign: 'center', borderRadius: '16px', background: 'var(--bg-primary)', animation: 'popInBounceSmooth 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards' }} onClick={e => e.stopPropagation()}>
             <h2 style={{ fontSize: '18px', marginBottom: '24px', fontWeight: 600, color: 'var(--text-primary)' }}>Are you sure logout ?</h2>
             <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <button className="ctx-btn cancel" style={{ flex: 1, height: '46px', padding: '0 12px', background: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: '100px', border: '1px solid var(--border-soft)', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 600 }} onClick={() => setShowLogoutConfirm(false)}>
                   Cancel
                </button>
                <button className="ctx-btn destructive" style={{ flex: 1, height: '46px', padding: '0 12px', background: 'var(--accent)', color: 'white', borderRadius: '100px', border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 600, position: 'relative' }} onClick={performLogoutChain} disabled={isLoggingOut}>
                   {isLoggingOut ? (
                     <div className="text-blast-anim" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                         <div className="custom-loader">
                            <span></span><span></span><span></span><span></span>
                            <span></span><span></span><span></span><span></span>
                            <span></span><span></span><span></span><span></span>
                         </div>
                     </div>
                   ) : 'Logout'}
                </button>
             </div>
          </div>
        </div>
      )}

      {(longPressedMessage && !deleteTransition) && (
         <div className="interaction-overlay active" onPointerDown={closeInteraction} />
      )}
      {reactionViewerMsgId && <div className="interaction-overlay active" onPointerDown={() => setReactionViewerMsgId(null)} />}

      <div className="chat-container-split">
        <main className="chat-main">
          {chatMessages.length === 0 ? (
            <div className="empty-state fade-in-smooth" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', opacity: 0.85 }}>
               <h2 className="empty-title" style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>Welcome to my Forum-N</h2>
               <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>powered by Izana Xihad</p>
            </div>
          ) : (
            <div className="messages-container fade-in-smooth">

              {chatMessages.map((msg, index) => {
                const lastValidMsgId = chatMessages.filter(m => m.sender === msg.sender && !m.isDeletedForEveryone).pop()?.id;
                const isLastFromSender = msg.id === lastValidMsgId;
                const isSenderTyping = isLastFromSender && (msg.sender === currentUser ? isTyping : (typingUsers.includes(msg.sender) && activeUsers.includes(msg.sender)));

                return (
                 <Bubble
                  key={msg.id}
                  id={msg.id}
                  text={msg.text}
                  media={msg.media}
                  timestamp={msg.timestamp}
                  isLastInChat={index === chatMessages.length - 1}
                  status={msg.status}
                  sender={msg.sender}
                  isOwnMessage={msg.sender === currentUser}
                  isDeleted={msg.isDeleted}
                  isDeletedForEveryone={msg.isDeletedForEveryone}
                  replyTo={msg.replyTo}
                  reactions={msg.reactions}
                  animationDelay={index * 0.015}
                  activeUsers={activeUsers}
                  onLongPress={(id, rect) => setLongPressedMessage({ id, rect, isOwn: msg.isOwnMessage })}
                  onShortClick={(id, rect) => {
                    // Fix: Stop double popup so options pop up doesn't come with emoji menu
                    if (longPressedMessage && longPressedMessage.id === id) return;
                    
                    // Toggle: if same message clicked again, close
                    if (shortClickedMessage && shortClickedMessage.id === id) {
                      setShortClickedMessage(null);
                    } else {
                      setShortClickedMessage({ id, rect, isOwn: msg.isOwnMessage });
                    }
                  }}
                  onSwipeReply={handleSwipeReply}
                  onReactionClick={(id) => setReactionViewerMsgId(id)}
                  onMediaPreview={(url, type, content) => setMediaPreview({ url, type, content })}
                  isFocused={(longPressedMessage?.id === msg.id) || (shortClickedMessage?.id === msg.id)}
                  isCopied={copiedMsgId === msg.id}
                  isSenderTyping={isSenderTyping}
                 />
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>
        
        <Active onUserClick={(u) => inputBoxRef.current?.insertMention(u)} users={activeUsers} currentUser={currentUser} typingUsers={typingUsers} />
      </div>

      {shortClickedMessage && activeEmojiMsg && !activeEmojiMsg.isDeletedForEveryone && (
        <div key={activeEmojiMsg.id + '-emoji'} className={`reaction-menu ${emojiBarOpen ? 'emoji-bar-open' : ''}`} style={emojiStyles} onClick={e => e.stopPropagation()}
          onAnimationEnd={() => setEmojiBarOpen(true)}
        >
          {AVAILABLE_REACTIONS.map((em, index) => (
            <span 
              key={em} 
              className="reaction-emoji animate-grow-seq" 
              style={{ animationDelay: `${index * 0.04}s` }} 
              onClick={(e) => { e.stopPropagation(); handleReact(em); }}
            >
              {em}
            </span>
          ))}
        </div>
      )}

      {longPressedMessage && activeOptionsMsg && !activeOptionsMsg.isDeletedForEveryone && !deleteTransition && (
        <div className="context-action-list" style={{ ...optStyles, background: 'var(--bg-primary)' }} onClick={e => e.stopPropagation()}>
            <div className="context-actions-main animate-slow-pop" style={{ display: 'flex', flexDirection: 'column' }}>
               <button className="ctx-btn" onClick={(e) => { e.stopPropagation(); handleReplyAction(); }}>Reply</button>
               {activeOptionsMsg.text && (
                 <button className="ctx-btn" onClick={(e) => { e.stopPropagation(); handleCopy(); }}>
                   <span>Copy</span>
                 </button>
               )}
               <button className="ctx-btn destructive" onClick={(e) => {
                 e.stopPropagation();
                 // Start delete transition: close options first, then show delete confirmation
                 const msgId = activeOptionsMsg.id;
                 setPendingDeleteMsgId(msgId);
                 setDeleteTransition(true);
                 // Close the options menu with a slight delay for animation
                 setTimeout(() => {
                   setShowDeleteConfirm(true);
                 }, 250);
               }}>Delete</button>
            </div>
        </div>
      )}

      {/* Delete Confirmation Popup - shown after options close animation */}
      {showDeleteConfirm && pendingDeleteMsgId && (() => {
        const delMsg = messages.find(m => m.id === pendingDeleteMsgId);
        if (!delMsg) return null;
        return (
          <>
            <div className="interaction-overlay active" onPointerDown={closeInteraction} />
            <div className="context-action-list" style={{ ...optStyles, background: 'var(--bg-primary)' }} onClick={e => e.stopPropagation()}>
              <div className="context-actions-main animate-slow-pop" style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="ctx-title" style={{ padding: '10px 14px 4px' }}>Delete Message</span>
                <button className="ctx-btn" onClick={(e) => { e.stopPropagation(); handleDelete('for-me'); }}>Delete for me</button>
                {delMsg.sender === currentUser && (
                  <button className="ctx-btn destructive" onClick={(e) => { e.stopPropagation(); handleDelete('for-everyone'); }}>Delete for everyone</button>
                )}
                <button className="ctx-btn cancel" onClick={(e) => { e.stopPropagation(); closeInteraction(); }}>Cancel</button>
              </div>
            </div>
          </>
        );
      })()}

      {reactionViewerMsgId && reactionsViewerMessage && reactionsViewerMessage.reactions && (
        <div className="reaction-viewer-modal animate-slow-pop" onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
           <div className="reaction-viewer-header" style={{ justifyContent: 'center' }}>
             <span>Reactions</span>
           </div>
           <div className="reaction-viewer-list">
             {Object.entries(reactionsViewerMessage.reactions).map(([emoji, users]) => (
               users.map(u => (
                 <div key={`${emoji}-${u}`} className="reaction-viewer-item">
                   <div className="rv-user-info">
                     <span className="rv-emoji">{emoji}</span>
                     <span className="rv-username">{u}</span>
                   </div>
                   {u === currentUser && (
                     <button className="rv-remove-btn" onClick={(e) => { e.stopPropagation(); handleRemoveOwnReaction(reactionViewerMsgId, emoji); }}>✕</button>
                   )}
                 </div>
               ))
             ))}
           </div>
        </div>
      )}

      {mediaPreview && (
        <div className="media-preview-container" onClick={() => setMediaPreview(null)}>
           <span className="media-preview-close" onClick={() => setMediaPreview(null)}>✕</span>
           {mediaPreview.type === 'image' ? (
             <img src={mediaPreview.url} className="media-preview-visual" onClick={(e) => e.stopPropagation()} />
           ) : mediaPreview.type === 'video' ? (
             <video src={mediaPreview.url} controls autoPlay className="media-preview-visual" onClick={(e) => e.stopPropagation()} />
           ) : (
             <div className="text-editor-modal" style={{ maxWidth: '80vw', maxHeight: '80vh', overflowY: 'auto', padding: '20px', background: 'var(--bg-card)' }} onClick={(e) => e.stopPropagation()}>
               <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: '1.6' }}>{mediaPreview.content}</div>
             </div>
           )}
        </div>
      )}

      {/* Copied Toast - mini popup above input */}
      {showCopiedToast && (
        <div className="copied-toast-container">
          <div className="copied-toast animate-slow-pop">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span>Copied</span>
          </div>
        </div>
      )}

      {showSettings && <Settings onClose={() => setShowSettings(false)} />}
      {showActivity && <Activity onClose={() => setShowActivity(false)} currentUser={currentUser} />}

      <InputBox
        ref={inputBoxRef}
        onSend={handleSend}
        activeUsers={activeUsers}
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
        onTypingStart={handleTypingStart}
        onMediaPreview={(url, type, content) => setMediaPreview({ url, type, content })}
        isSending={isSending}
      />
    </div>
  );
};

export default Home;
