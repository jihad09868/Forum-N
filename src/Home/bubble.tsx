import React, { useRef, useState, useCallback } from 'react';

export type MessageStatus = 'sent' | 'seen';

export interface MediaAttachment {
  type: 'image' | 'video' | 'text';
  url: string;
  content?: string;
  name?: string;
}

export interface BubbleProps {
  id: string;
  text?: string;
  media?: MediaAttachment;
  timestamp: Date;
  isLastInChat: boolean;
  status: MessageStatus;
  sender: string;
  isOwnMessage: boolean;
  isDeleted?: boolean;
  isDeletedForEveryone?: boolean;
  replyTo?: { text?: string; media?: MediaAttachment; sender: string };
  reactions?: Record<string, string[]>;
  animationDelay?: number;
  activeUsers: string[];
  onLongPress: (id: string, rect: DOMRect) => void;
  onShortClick: (id: string, rect: DOMRect) => void;
  onSwipeReply: (id: string) => void;
  onReactionClick: (id: string) => void;
  onMediaPreview: (url: string, type: 'image' | 'video' | 'text', content?: string) => void;
  isFocused: boolean;
  isCopied?: boolean;
  isSenderTyping?: boolean;
}

const formatTime = (date: Date) => {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${mm}/${dd}/${yyyy} ${hours}:${minutes} ${ampm}`;
};

const TickIcon: React.FC<{ type: 'sent' | 'seen' }> = ({ type }) => {
  if (type === 'seen') {
    return (
      <svg className="tick-icon double" width="14" height="8" viewBox="0 0 24 14" fill="none">
        <path d="M1.5 7.5L5.5 11.5L13.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7.5 7.5L11.5 11.5L19.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="tick-icon single" width="10" height="8" viewBox="0 0 18 14" fill="none">
      <path d="M1.5 7.5L5.5 11.5L15.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const renderMessageText = (text: string, activeUsers: string[]) => {
  if (!text) return null;
  const mentionPattern = /@([a-zA-Z0-9_]+)/g;
  let matches = [];
  let match;
  while ((match = mentionPattern.exec(text)) !== null) {
    if (activeUsers.includes(match[1])) {
      matches.push({ username: match[1], index: match.index, length: match[0].length });
    }
  }

  if (matches.length === 0) return text;

  let lastIndex = 0;
  const parts = [];
  matches.forEach((m, i) => {
    if (m.index > lastIndex) {
      parts.push(text.substring(lastIndex, m.index));
    }
    parts.push(<span key={i} className="mention-text">{m.username}</span>);
    lastIndex = m.index + m.length;
  });
  if (lastIndex < text.length) parts.push(text.substring(lastIndex));

  return parts;
};

const Bubble: React.FC<BubbleProps> = ({
  id, text, media, timestamp, status, sender,
  isLastInChat,
  isOwnMessage, isDeleted, isDeletedForEveryone,
  replyTo, reactions, animationDelay = 0, activeUsers,
  onLongPress, onShortClick, onSwipeReply, onReactionClick, onMediaPreview, isFocused, isCopied,
  isSenderTyping
}) => {
  const [translateX, setTranslateX] = useState(0);
  const swipeStatus = useRef<'none' | 'swiping'>('none');
  
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const pressStartTime = useRef(0);
  
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPressing = useRef(false);
  const movedTooMuch = useRef(false);
  
  const bubbleRef = useRef<HTMLDivElement>(null);

  const startPress = useCallback((clientX: number, clientY: number) => {
    if (isDeletedForEveryone || isDeleted) return;
    isPressing.current = true;
    movedTooMuch.current = false;
    touchStartX.current = clientX;
    touchStartY.current = clientY;
    swipeStatus.current = 'none';
    pressStartTime.current = Date.now();

    longPressTimer.current = setTimeout(() => {
      // Execute long press if untouched heavily
      if (isPressing.current && !movedTooMuch.current) {
        if (bubbleRef.current) {
          onLongPress(id, bubbleRef.current.getBoundingClientRect());
        }
        isPressing.current = false; 
      }
    }, 400); 
  }, [id, isDeleted, isDeletedForEveryone, onLongPress]);

  const endPress = useCallback((e?: React.TouchEvent | React.MouseEvent) => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }

    if (swipeStatus.current === 'swiping') {
      if (translateX > 50) {
        onSwipeReply(id);
      }
      setTranslateX(0); 
      swipeStatus.current = 'none';
      isPressing.current = false;
      return;
    }

    if (isPressing.current && !movedTooMuch.current) {
      const duration = Date.now() - pressStartTime.current;
      if (duration < 600 && bubbleRef.current) {
        if (e) e.stopPropagation(); // prevent closing menu immediately out of bind bounds
        onShortClick(id, bubbleRef.current.getBoundingClientRect());
      }
    } else if (!isPressing.current && !movedTooMuch.current && swipeStatus.current === 'none') {
      // Long press already fired, prevent default to block synthetic ghost clicks
      if (e && e.cancelable) {
        e.preventDefault();
      }
    }
    isPressing.current = false;
  }, [id, onSwipeReply, translateX, onShortClick]);

  const onTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    let clientX = 0; let clientY = 0;
    if ('touches' in e) { clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; }
    else { clientX = (e as React.MouseEvent).clientX; clientY = (e as React.MouseEvent).clientY; }
    startPress(clientX, clientY);
  };

  const onTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isPressing.current) return;
    
    let clientX = 0; let clientY = 0;
    if ('touches' in e) { clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; }
    else { clientX = (e as React.MouseEvent).clientX; clientY = (e as React.MouseEvent).clientY; }

    const deltaX = clientX - touchStartX.current;
    const deltaY = clientY - touchStartY.current;
    
    if (deltaX > 8 && Math.abs(deltaY) < 30) {
      movedTooMuch.current = true;
      swipeStatus.current = 'swiping';
      const easeDelta = Math.min(deltaX, 80);
      setTranslateX(easeDelta);
    } else if (Math.abs(deltaX) > 15 || Math.abs(deltaY) > 25) {
      movedTooMuch.current = true;
    }
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isDeletedForEveryone || isDeleted) return;
    // User requested right mouse click mapping directly to emoji menu as standard fallback
    if (bubbleRef.current) {
      onShortClick(id, bubbleRef.current.getBoundingClientRect());
    }
  };

  if (isDeletedForEveryone || isDeleted) {
    return (
      <div className={`message-wrapper message-enter left-align ${isFocused ? 'focused-bubble' : ''}`}>
        <div className={`message-bubble deleted-bubble ${isOwnMessage ? 'user' : 'other-user'}`}>
          <p className="deleted-text">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ marginRight: 4, verticalAlign: 'middle' }}>
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
              <path d="M15 9l-6 6M9 9l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
            </svg>
            This message was deleted
          </p>
        </div>
      </div>
    );
  }

  const hasReactions = reactions && Object.keys(reactions).length > 0;

  return (
    <div
      className={`message-wrapper message-enter left-align ${isFocused ? 'focused-bubble' : ''}`}
      style={{ animationDelay: `${animationDelay}s` }}
    >
      <div 
        className="bubble-content-wrap" 
        style={{ transform: `translateX(${translateX}px)`, transition: swipeStatus.current === 'none' ? 'transform 0.2s ease' : 'none' }}
      >
        {/* User explicitly requested own username visible in the same way above bubbles natively */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px', paddingLeft: '4px' }}>
          <span className="bubble-sender" style={{ margin: 0, paddingLeft: 0, color: '#8b5a2b', fontSize: '12.5px', fontWeight: 700 }}>{sender}</span>
          {isSenderTyping && (
             <span className="bubble-sender" style={{ margin: 0, paddingLeft: 0, display: 'inline-flex', alignItems: 'center', opacity: 0.9, color: '#8b5a2b', fontSize: '12.5px', fontWeight: 700 }}>
                is typing<span className="anim-dots" style={{ width: '12px', marginLeft: '2px' }} />
             </span>
          )}
        </div>
        
        <div
          ref={bubbleRef}
          className={`message-bubble ${media ? 'media-bubble' : (isOwnMessage ? 'user' : 'other-user')}`}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={endPress}
          onMouseDown={onTouchStart}
          onMouseMove={onTouchMove}
          onMouseUp={endPress}
          onMouseLeave={() => endPress()}
          onContextMenu={onContextMenu}
          onClick={(e) => {
            // Only stopPropagation to prevent parent chat-app from closing the emoji menu
            // The actual short click logic is handled in endPress via mouseUp/touchEnd
            if (!isDeleted && !isDeletedForEveryone) {
              e.stopPropagation();
            }
          }}
        >
          {replyTo && (
            <div className={`replied-snippet ${isOwnMessage ? 'own-reply' : 'other-reply'}`}>
              <span className="reply-sender">{replyTo.sender}</span>
              <div style={{ display: 'flex', alignItems: 'center', marginTop: '4px' }}>
                {replyTo.media && replyTo.media.type !== 'text' && (
                  replyTo.media.type === 'video' ? 
                    <video src={replyTo.media.url} className="reply-vid-thum" style={{ width: 24, height: 24, borderRadius: 4, marginRight: 6, objectFit: 'cover' }} /> :
                    <img src={replyTo.media.url} className="reply-img-thum" style={{ width: 24, height: 24, borderRadius: 4, marginRight: 6, objectFit: 'cover' }} />
                )}
                <span className="reply-text">
                  {replyTo.media && replyTo.media.type !== 'text' ? (replyTo.media.name || (replyTo.media.type === 'video' ? 'Video' : 'Photo')) : replyTo.text}
                </span>
              </div>
            </div>
          )}

          {media && (
            <div 
              className="media-content" 
              onClick={(e) => {
                e.stopPropagation();
                if (movedTooMuch.current || isDeletedForEveryone || isDeleted) return;
                const duration = Date.now() - pressStartTime.current;
                if (duration < 300) {
                  onMediaPreview(media.url, media.type);
                }
              }}
            >
              {media.type === 'image' ? (
                <img src={media.url} alt="attachment" className="bubble-image" />
              ) : media.type === 'video' ? (
                <div className="bubble-video-wrap">
                  <video src={media.url} className="bubble-video" preload="metadata" />
                  <div className="video-play-icon">▶</div>
                </div>
              ) : (
                <div className="text-attachment-bubble-display" onClick={() => onMediaPreview('', 'text', media.content)}>
                   {media.content}
                </div>
              )}
            </div>
          )}

          {text && (
            <div className="message-text-wrap">
              <p className="message-text">
                {renderMessageText(text, activeUsers)}
              </p>
              {isCopied && (
                <span className="copied-tick-inline">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </span>
              )}
            </div>
          )}

          <div className={`message-meta ${(media && media.type !== 'text') ? 'media-meta' : ''}`}>
             <span className="message-time">{formatTime(timestamp)}</span>
             {isOwnMessage && isLastInChat && (
               <span className={`message-status ${status}`}>
                 <TickIcon type={status} />
               </span>
             )}
          </div>
        </div>

        {translateX > 20 && (
          <div className="swipe-reply-icon" style={{ opacity: Math.min(translateX / 50, 1) }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 13L5 9l4-4M5 9h11a4 4 0 010 8h-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
        )}

        {hasReactions && (
          <div 
            className={`reaction-badge left-align ${media ? 'media-reaction' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onReactionClick(id);
            }}
            /* Specific fix to ensure media reactions explicitly drop down securely below the image */
            style={media ? { bottom: '-26px', right: '0px' } : {}}
          >
            {Object.entries(reactions!).map(([emoji, users]) => (
              users.length > 0 && (
                <div key={emoji} className="reaction-chip">
                  <span>{emoji}</span>
                  {users.length > 1 && <span className="react-count">{users.length}</span>}
                </div>
              )
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Bubble;
