import React, { useState, useRef, useCallback } from 'react';
import './home.css';

export interface Attachment {
  type: 'image' | 'video' | 'text';
  url?: string;
  content?: string;
  name?: string;
}

interface InputBoxProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  activeUsers: string[];
  replyingTo: any | null;
  onCancelReply: () => void;
  onTypingStart: () => void;
  onMediaPreview: (url: string, type: 'image' | 'video' | 'text', content?: string) => void;
  isSending: boolean;
}

export interface InputBoxHandle {
  insertMention: (username: string) => void;
}

const InputBox = React.forwardRef<InputBoxHandle, InputBoxProps>(({
  onSend, activeUsers, replyingTo, onCancelReply, onTypingStart, onMediaPreview, isSending
}, ref) => {
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [mentionFilter, setMentionFilter] = useState<string | null>(null);
  const [editingTextAttIndex, setEditingTextAttIndex] = useState<number | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useImperativeHandle(ref, () => ({
    insertMention: (username: string) => {
      setInputText((prev: string) => {
        const space = prev.length === 0 || prev.endsWith(' ') ? '' : ' ';
        return prev + space + `@${username} `;
      });
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          // Force resize
          handleInputChange({ target: inputRef.current } as any);
        }
      }, 0);
    }
  }));

  const handleInputScroll = useCallback(() => {
    if (inputRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = inputRef.current.scrollTop;
      backdropRef.current.scrollLeft = inputRef.current.scrollLeft;
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputText(val);

    // Call typing
    onTypingStart();
    
    // Force cursor absolutely to the end per user explicit requirement
    const el = e.target;
    requestAnimationFrame(() => {
      if (el) el.selectionStart = el.selectionEnd = el.value.length;
    });

    // Check for @mention trigger
    // If it's just @, show the list.
    const match = val.match(/@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionFilter(match[1]);
    } else {
      setMentionFilter(null);
    }

    if (inputRef.current && backdropRef.current) {
      inputRef.current.style.height = 'auto';
      backdropRef.current.style.height = 'auto';
      const scrollHeight = inputRef.current.scrollHeight;
      const height = Math.min(scrollHeight, 90);
      inputRef.current.style.height = height + 'px';
      backdropRef.current.style.height = height + 'px';
      
      // Auto-scroll to bottom to keep cursor visible
      inputRef.current.scrollTop = inputRef.current.scrollHeight;
      
      // Force sync scroll
      backdropRef.current.scrollTop = inputRef.current.scrollTop;
    }
  };

  const insertMentionFromList = (username: string) => {
    setInputText((prev: string) => prev.replace(/@[a-zA-Z0-9_]*$/, `@${username} `));
    setMentionFilter(null);
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        handleInputChange({ target: inputRef.current } as any);
      }
    }, 0);
  };

  const removeMention = (username: string) => {
    setInputText((prev: string) => {
      // Create regex to match @username with optional trailing space
      const regex = new RegExp(`@${username}\\s?`, 'g');
      return prev.replace(regex, '');
    });
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        // Reset height and scroll
        handleInputChange({ target: inputRef.current } as any);
      }
    }, 0);
  };

  const renderInputBackdrop = () => {
    const textWithFakeTrail = inputText + (inputText.endsWith('\n') ? ' ' : '');
    const tokens = textWithFakeTrail.split(/(@[a-zA-Z0-9_]+)/g);
    
    return tokens.map((part, i) => {
      if (part.startsWith('@')) {
        const potentialUser = part.substring(1);
        if (activeUsers.includes(potentialUser)) {
          return (
            <span key={i} className="mention-highlight">
              {part}
              <span 
                className="mention-x-btn" 
                onPointerDown={(e) => { 
                  e.preventDefault(); 
                  e.stopPropagation(); 
                  removeMention(potentialUser); 
                }}
              >✕</span>
            </span>
          );
        }
      }
      return <span key={i}>{part}</span>;
    });
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const fileList = Array.from(e.target.files);
      const newAttachments: Attachment[] = [];
      for (const file of fileList) {
        try {
          const base64 = await fileToBase64(file);
          newAttachments.push({
            type: (file.type.startsWith('video/') ? 'video' : 'image') as 'video' | 'image',
            url: base64,
            name: file.name
          });
        } catch (err) { console.error("File read error:", err); }
      }
      setAttachments((prev: Attachment[]) => [...prev, ...newAttachments]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (inputRef.current) inputRef.current.focus();
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev: Attachment[]) => prev.filter((_, i) => i !== index));
    if (inputRef.current) inputRef.current.focus();
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (e.clipboardData.files && e.clipboardData.files.length > 0) {
      e.preventDefault();
      const files = Array.from(e.clipboardData.files).filter(file => file.type.startsWith('image/') || file.type.startsWith('video/'));
      const newAttachments: Attachment[] = [];
      for (const file of files) {
        try {
          const base64 = await fileToBase64(file);
          newAttachments.push({
            type: (file.type.startsWith('video/') ? 'video' : 'image') as 'video' | 'image',
            url: base64,
            name: file.name
          });
        } catch (err) { console.error("Paste read error:", err); }
      }
      if (newAttachments.length > 0) {
        setAttachments((prev: Attachment[]) => [...prev, ...newAttachments]);
      }
    } else {
      const pastedText = e.clipboardData.getData('text');
      if (pastedText && (pastedText.length > 200 || pastedText.includes('\n\n'))) {
        e.preventDefault();
        setAttachments((prev: Attachment[]) => [...prev, {
          type: 'text',
          content: pastedText,
          name: 'Pasted Text'
        }]);
      }
    }
  };

  const handleEditPastedText = (index: number) => {
    setEditingTextAttIndex(index);
  };

  const saveEditedText = (index: number, newContent: string) => {
    setAttachments((prev: Attachment[]) => prev.map((att, i) => i === index ? { ...att, content: newContent } : att));
    setEditingTextAttIndex(null);
  };

  const executeAction = (e: React.PointerEvent | React.MouseEvent, action: () => void) => {
    e.stopPropagation();
    e.preventDefault();
    action();
  };

  const submit = () => {
    const trimmed = inputText.trim();
    if ((!trimmed && attachments.length === 0) || isSending) return;
    onSend(trimmed, attachments);
    setInputText('');
    setAttachments([]);
    setMentionFilter(null);
    if (inputRef.current && backdropRef.current) {
      inputRef.current.style.height = 'auto';
      backdropRef.current.style.height = 'auto';
      inputRef.current.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const isActive = inputText.trim() || attachments.length > 0;

  return (
    <footer className="chat-footer">
      <div className="input-container">
        
        {attachments.length > 0 && (
          <div className="input-attachments-row" onClick={(e) => e.stopPropagation()}>
            {attachments.map((att, i) => (
              <div key={i} className="attachment-thumb-wrap">
                {att.type === 'text' ? (
                  <div className="attachment-text-thumb" onClick={() => handleEditPastedText(i)}>
                    <div className="text-thumb-preview">{att.content}</div>
                    <button className="edit-att-btn" onClick={(e) => { e.stopPropagation(); handleEditPastedText(i); }}>✎</button>
                  </div>
                ) : (
                  <div className="media-thumb-inner" onClick={() => onMediaPreview(att.url!, att.type as 'image' | 'video')}>
                    {att.type === 'image' ? (
                      <img src={att.url} alt="upload preview" className="attachment-thumb" />
                    ) : (
                      <div className="attachment-video-thumb">
                         <video src={att.url} preload="metadata" />
                         <span className="vid-play-small">▶</span>
                      </div>
                    )}
                  </div>
                )}
                <button className="remove-att-btn" onClick={(e) => executeAction(e, () => removeAttachment(i))}>✕</button>
              </div>
            ))}
          </div>
        )}

        {editingTextAttIndex !== null && (
          <div className="text-editor-overlay" onClick={() => setEditingTextAttIndex(null)}>
            <div className="text-editor-modal" onClick={e => e.stopPropagation()}>
              <header>Edit Text Content</header>
              <textarea 
                defaultValue={attachments[editingTextAttIndex].content} 
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.ctrlKey) {
                    saveEditedText(editingTextAttIndex!, e.currentTarget.value);
                  }
                }}
                ref={(t) => { if (t) t.focus(); }}
              />
              <div className="editor-footer">
                <button onClick={() => setEditingTextAttIndex(null)}>Cancel</button>
                <button 
                  className="save-btn" 
                  onClick={(e) => {
                    const textArea = e.currentTarget.parentElement?.previousElementSibling as HTMLTextAreaElement;
                    saveEditedText(editingTextAttIndex!, textArea.value);
                  }}
                >Save (Ctrl+Enter)</button>
              </div>
            </div>
          </div>
        )}

        {replyingTo && (
          <div className="input-reply-preview" onClick={(e) => e.stopPropagation()}>
            <div className="reply-preview-content" style={{ display: 'flex', alignItems: 'center' }}>
              {replyingTo.media && replyingTo.media.type !== 'text' && (
                replyingTo.media.type === 'video' ? (
                  <video src={replyingTo.media.url} className="reply-vid-thum" style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', marginRight: 8 }} />
                ) : (
                  <img src={replyingTo.media.url} className="reply-img-thum" alt="reply-thum" style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', marginRight: 8 }} />
                )
              )}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span className="reply-preview-sender">Replying to {replyingTo.sender}</span>
                <span className="reply-preview-text">
                   {replyingTo.media && replyingTo.media.type !== 'text' ? (replyingTo.media.name || 'Media attachment') : replyingTo.text}
                </span>
              </div>
            </div>
            <button className="cancel-reply-btn" onClick={() => onCancelReply()}>✕</button>
          </div>
        )}

        <div className="input-wrapper" style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
          
          {mentionFilter !== null && (
            <div className="mention-popup animate-pop-in">
              {activeUsers.filter(u => u.toLowerCase().startsWith(mentionFilter.toLowerCase())).map(u => (
                <div key={u} className="mention-popup-item" onPointerDown={(e) => { e.preventDefault(); insertMentionFromList(u); }}>
                  <span className="mention-avatar">{u.charAt(0).toUpperCase()}</span>
                  <span>{u}</span>
                </div>
              ))}
            </div>
          )}

          <button className="upload-btn" onClick={() => fileInputRef.current?.click()}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
          <input 
            type="file" 
            multiple 
            accept="image/*,video/*" 
            ref={fileInputRef} 
            style={{ display: 'none' }} 
            onChange={handleFileSelect} 
          />

          <div className="input-highlight-container" style={{ position: 'relative', flex: 1 }}>
            <div ref={backdropRef} className="input-highlight-backdrop" aria-hidden="true" style={{ position: 'absolute', zIndex: 1, pointerEvents: 'none' }}>
              {renderInputBackdrop()}
            </div>
            <textarea
              ref={inputRef}
              className="chat-input styled-input"
              style={{ zIndex: 2, position: 'relative' }}
              placeholder="Type a message..."
              value={inputText}
              onChange={handleInputChange}
              onScroll={handleInputScroll}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onClick={(e) => {
                const target = e.currentTarget;
                // Only snap to the end if they are NOT trying to select text
                if (target.selectionStart === target.selectionEnd) {
                  requestAnimationFrame(() => {
                    if (target) target.selectionStart = target.selectionEnd = target.value.length;
                  });
                }
              }}
              rows={1}
              spellCheck={false}
            />
          </div>
          
          <button className={`send-btn ${isActive ? 'active' : ''} ${isSending ? 'sending' : ''}`} onClick={submit}>
            <svg className="send-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12l7 7 7-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
});

export default InputBox;
