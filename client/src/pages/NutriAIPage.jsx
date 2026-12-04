import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  MessageSquare,
  AlertCircle,
  Bot,
  User,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO } from '../utils/dateUtils';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

const SUGGESTED_PROMPTS = [
  'Analyze my nutrition today.',
  'What nutrients am I missing?',
  'Suggest a healthy dinner.',
  'How can I increase my protein intake?',
  'Suggest recipes using my ingredients.',
  'Analyze my added sugar intake.',
  'Help me reach my daily nutrition goals.',
];

export function NutriAIPage() {
  const { addToast } = useToast();
  const [status, setStatus] = useState({ configured: true, model: 'gemini-2.5-flash' });
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [pendingAction, setPendingAction] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);

  const loadInitial = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [statusRes, convRes] = await Promise.all([
        api.get('/ai/status'),
        api.get('/ai/conversations'),
      ]);
      setStatus({
        configured: Boolean(statusRes.data?.configured),
        model: statusRes.data?.model || 'gemini-2.5-flash',
      });
      setConversations(convRes.data?.conversations || []);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoadingHistory(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSelectConversation = async (id) => {
    setError('');
    try {
      const { data } = await api.get(`/ai/conversations/${id}`);
      setActiveId(id);
      setMessages(data.conversation?.messages || []);
      setPendingAction(data.conversation?.pendingAction || null);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleNewConversation = () => {
    setActiveId(null);
    setMessages([]);
    setPendingAction(null);
    setError('');
  };

  const handleDeleteConversation = async (id, e) => {
    e?.stopPropagation();
    try {
      await api.delete(`/ai/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      addToast('Conversation deleted.');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleSend = async (promptOverride = null) => {
    const text = (promptOverride !== null ? promptOverride : input).trim();
    if (!text || sending) return;

    setError('');
    if (promptOverride === null) setInput('');

    const optimisticUserMsg = { role: 'user', content: text, _id: `tmp-${Date.now()}` };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setSending(true);

    try {
      const { data } = await api.post('/ai/chat', {
        message: text,
        conversationId: activeId,
        date: getTodayISO(),
      });

      const conv = data.conversation;
      setActiveId(conv._id);
      setMessages(conv.messages || []);
      setPendingAction(conv.pendingAction || null);
      setConversations((prev) => {
        const filtered = prev.filter((c) => c._id !== conv._id);
        return [
          {
            _id: conv._id,
            title: conv.title,
            lastActivityAt: conv.lastActivityAt,
          },
          ...filtered,
        ];
      });
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setMessages((prev) => prev.filter((m) => m._id !== optimisticUserMsg._id));
    } finally {
      setSending(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!activeId || confirming) return;
    setConfirming(true);
    setError('');
    try {
      const { data } = await api.post(`/ai/conversations/${activeId}/confirm`);
      setMessages(data.conversation?.messages || []);
      setPendingAction(null);
      addToast(data.result?.message || 'Action completed!');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setConfirming(false);
    }
  };

  const handleCancelAction = async () => {
    if (!activeId || confirming) return;
    setConfirming(true);
    setError('');
    try {
      const { data } = await api.post(`/ai/conversations/${activeId}/cancel`);
      setMessages(data.conversation?.messages || []);
      setPendingAction(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setConfirming(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">NutriAI</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-nt-accent/30 bg-nt-accent/15 px-2.5 py-0.5 text-[11px] font-medium text-nt-mint">
              <Sparkles className="h-3 w-3" />
              {status.model}
            </span>
          </div>
          <p className="text-sm text-[var(--nt-muted)]">
            Ask about your daily nutrition, goals, added sugar, recipes, and meal ideas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <Button variant="secondary" size="sm" onClick={handleNewConversation}>
              <RotateCcw className="h-4 w-4" />
              Clear Chat
            </Button>
          )}
          <Button size="sm" onClick={handleNewConversation}>
            <Plus className="h-4 w-4" />
            New Conversation
          </Button>
        </div>
      </div>

      {!status.configured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-amber-300" />
          <div>
            <p className="font-semibold">Gemini API key not configured</p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              Add <code className="font-mono bg-black/30 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> to your root{' '}
              <code className="font-mono bg-black/30 px-1.5 py-0.5 rounded">.env</code> file and restart the server to enable NutriAI. All other NutriTrack features continue working normally.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Conversation History Sidebar */}
        <Card className="lg:col-span-3 flex flex-col max-h-[640px]">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--nt-border)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--nt-muted)]">
              History
            </span>
            <span className="text-xs text-[var(--nt-muted)]">{conversations.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {loadingHistory ? (
              <p className="text-xs text-[var(--nt-muted)] py-4 text-center">Loading history...</p>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-[var(--nt-muted)] py-4 text-center">
                No saved conversations yet.
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv._id}
                  onClick={() => handleSelectConversation(conv._id)}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs cursor-pointer transition-colors border ${
                    activeId === conv._id
                      ? 'bg-nt-accent/15 text-nt-mint border-nt-accent/30'
                      : 'border-transparent text-[var(--nt-muted)] hover:bg-[var(--nt-elevated)] hover:text-[var(--nt-text)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-medium">{conv.title || 'Conversation'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConversation(conv._id, e)}
                    aria-label="Delete conversation"
                    className="opacity-0 group-hover:opacity-100 text-rose-400 hover:text-rose-300 p-0.5 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Chat Area */}
        <Card className="lg:col-span-9 flex flex-col h-[640px] p-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-nt-accent/15 text-nt-mint border border-nt-accent/30">
                  <Bot className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">How can I help with your nutrition today?</h2>
                  <p className="text-xs text-[var(--nt-muted)] mt-1">
                    NutriAI reads your logged meals, goals, recipes, and custom ingredients for today without modifying your saved data.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending || !status.configured}
                      onClick={() => handleSend(prompt)}
                      className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-3 py-1.5 text-xs text-[var(--nt-text)] hover:border-nt-accent/50 hover:text-nt-mint transition-colors disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg._id || idx}
                      className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-nt-accent/15 text-nt-mint border border-nt-accent/30">
                          <Bot className="h-4 w-4" />
                        </div>
                      )}
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                          isUser
                            ? 'bg-nt-accent text-[#06140E] font-medium'
                            : 'border border-[var(--nt-border)] bg-[var(--nt-secondary)] text-[var(--nt-text)]'
                        }`}
                      >
                        {msg.content}
                      </div>
                      {isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--nt-elevated)] text-[var(--nt-muted)] border border-[var(--nt-border)]">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  );
                })}
                {sending && (
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-nt-accent/15 text-nt-mint border border-nt-accent/30">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="rounded-2xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] px-4 py-3 text-sm text-[var(--nt-muted)] flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-nt-mint" />
                      Analyzing your nutrition...
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {pendingAction && (
            <div className="mx-4 mb-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-nt-accent/40 bg-nt-accent/10 px-4 py-3 text-xs">
              <div>
                <p className="font-semibold text-nt-mint">Confirm Action</p>
                <p className="text-[var(--nt-text)] mt-0.5">{pendingAction.summary}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={handleCancelAction} disabled={confirming}>
                  Cancel
                </Button>
                <Button size="sm" onClick={handleConfirmAction} loading={confirming}>
                  Confirm
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div className="mx-4 mb-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="border-t border-[var(--nt-border)] bg-[var(--nt-secondary)] p-3 sm:p-4">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={sending}
                placeholder="Ask NutriAI... (Enter to send, Shift+Enter for new line)"
                className="flex-1 resize-none rounded-xl border border-[var(--nt-border)] bg-[var(--nt-bg)] px-3.5 py-2.5 text-sm text-[var(--nt-text)] placeholder:text-[var(--nt-muted)]/60 outline-none focus:border-nt-accent max-h-32"
              />
              <Button
                onClick={() => handleSend()}
                disabled={!input.trim() || sending || !status.configured}
                loading={sending}
              >
                <Send className="h-4 w-4" />
                Send
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
