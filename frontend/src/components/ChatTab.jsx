import { useEffect, useRef, useState } from 'react';
import { FiAlertTriangle, FiSend, FiShield } from 'react-icons/fi';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function ChatTab({ matchId, messages, onRequireAuth }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth('Sign in to join the AI-moderated live fan chat.');
      return;
    }
    const clean = text.trim();
    if (!clean) return;
    setSending(true);
    setError('');
    try {
      await apiRequest(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
        method: 'POST',
        body: { text: clean },
      });
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="kb-card-flat rounded-3xl overflow-hidden flex flex-col" style={{ minHeight: '420px', maxHeight: '560px' }}>
      <div className="px-4 py-3 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-sage-bg)' }}>
        <div className="flex items-center gap-2">
          <FiShield className="w-4 h-4" style={{ color: 'var(--kb-emerald)' }} />
          <span className="text-xs font-extrabold" style={{ color: 'var(--kb-ink)' }}>
            Live Fan Chat · AI Moderated
          </span>
        </div>
        <span className="text-[11px] font-semibold" style={{ color: 'var(--kb-ink-muted)' }}>
          5 msgs / 10s
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center py-12">
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
                No messages yet
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--kb-ink-muted)' }}>
                Say hi and cheer your team on!
              </p>
            </div>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = user && m.userId === user.id;
            return (
              <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <div className="text-[11px] font-bold mb-0.5 px-1" style={{ color: 'var(--kb-ink-muted)' }}>
                  {m.userName}
                  {m.userRole === 'admin' && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px]" style={{ background: 'var(--kb-apricot-bg)', color: 'var(--kb-apricot-accent)' }}>
                      ADMIN
                    </span>
                  )}
                </div>
                <div
                  className="max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed border"
                  style={
                    isMe
                      ? { background: 'var(--kb-emerald)', borderColor: 'var(--kb-emerald)', color: '#FFFFFF' }
                      : { background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }
                  }
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t space-y-2" style={{ borderColor: 'var(--kb-card-border)', background: 'var(--kb-card)' }}>
        {error && (
          <div
            className="flex items-start gap-2 px-3 py-2 rounded-xl border text-xs font-bold"
            style={{ background: '#FDECEF', borderColor: '#F5BCC6', color: 'var(--kb-crimson)' }}
            role="alert"
          >
            <FiAlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            maxLength={400}
            onChange={(e) => setText(e.target.value)}
            placeholder={user ? 'Cheer, react, predict…' : 'Log in to chat…'}
            className="flex-1 rounded-2xl px-3.5 py-2.5 text-sm border focus:outline-none focus:ring-2 focus:ring-[#0B6E4F]/30"
            style={{ background: 'var(--kb-linen)', borderColor: 'var(--kb-card-border)', color: 'var(--kb-ink)' }}
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="Send message"
            className="w-11 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 cursor-pointer transition hover:opacity-95 disabled:opacity-60"
            style={{ background: 'var(--kb-emerald)' }}
          >
            <FiSend className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
