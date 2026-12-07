import { useEffect, useRef, useState } from 'react';
import { buildModalErrorFromApi, buildModalErrorFromCatch } from '../lib/ai-errors';
import { getMessages, type Locale } from '../lib/i18n';
import BastingSpinner from './BastingSpinner';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface Props {
  tailoredId: string;
  companyName?: string;
  topSkill?: string;
  locale?: Locale;
  disabled?: boolean;
  embedded?: boolean;
}

export default function ApplicationQaChat({
  tailoredId,
  companyName = '',
  topSkill = '',
  locale = 'es',
  disabled = false,
  embedded = false,
}: Props) {
  const t = getMessages(locale).workspace.chat;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (threadRef.current && (messages.length > 0 || sending)) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const cleanCompany = companyName.trim();
  const cleanSkill = topSkill.trim();

  const suggestions: string[] = [
    t.promptWhyCompany(cleanCompany || undefined),
    ...(cleanSkill ? [t.promptExperienceWith(cleanSkill)] : []),
    t.promptRelevantAchievement,
    t.promptWhyHire,
  ];

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || sending || disabled) return;

    setErrorMsg('');
    const historyPayload = messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch(`/api/tailor/${tailoredId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: historyPayload,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        reply?: string;
        error?: string;
        errorTitle?: string;
        errorHint?: string;
        code?: string;
        retryable?: boolean;
      } | null;

      if (!res.ok || !data?.reply) {
        const modalErr = buildModalErrorFromApi(data, res.status, locale);
        setErrorMsg(modalErr.message || t.genericError);
        setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
        setInput(question);
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const modalErr = buildModalErrorFromCatch(err, locale);
      setErrorMsg(modalErr.message || t.genericError);
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput(question);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedId(null);
      }, 2000);
    } catch {
      // Fallback ignored silently if clipboard is unavailable
    }
  };

  const isBusy = sending || disabled;

  const content = (
    <>
      <p className="panel-copy">{t.lead}</p>

      <div className="qa-chat__suggestions" role="group" aria-label={t.suggestionsAria}>
        <span className="sample-row__label">{t.suggestionsLabel}</span>
        <div className="chip-group">
          {suggestions.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="chip-btn"
              disabled={isBusy}
              onClick={() => void sendQuestion(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {(messages.length > 0 || sending) && (
        <div
          ref={threadRef}
          className="qa-chat__thread"
          role="log"
          aria-label={t.threadAria}
          aria-live="polite"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={
                msg.role === 'user'
                  ? 'qa-chat__bubble qa-chat__bubble--user'
                  : 'qa-chat__bubble qa-chat__bubble--assistant'
              }
            >
              <div className="qa-chat__bubble-head">
                <span className="qa-chat__role">
                  {msg.role === 'user' ? t.youLabel : t.assistantLabel}
                </span>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact qa-chat__copy"
                    onClick={() => void handleCopy(msg.id, msg.content)}
                  >
                    {copiedId === msg.id ? t.copiedBtn : t.copyBtn}
                  </button>
                )}
              </div>
              <div className="qa-chat__text">{msg.content}</div>
            </div>
          ))}

          {sending && (
            <div className="qa-chat__bubble qa-chat__bubble--assistant qa-chat__bubble--loading">
              <div className="qa-chat__thinking">
                <BastingSpinner active={true} />
                <span>{t.thinkingText}</span>
              </div>
            </div>
          )}
        </div>
      )}

      <form className="qa-chat__form" onSubmit={handleSubmit} noValidate>
        <div className="field-box field-box--area qa-chat__input-box">
          <label htmlFor="qa-chat-input">{t.inputLabel}</label>
          <textarea
            id="qa-chat-input"
            rows={2}
            disabled={isBusy}
            placeholder={t.inputPlaceholder}
            value={input}
            aria-invalid={errorMsg ? 'true' : undefined}
            aria-describedby={errorMsg ? 'qa-chat-error' : undefined}
            onChange={(e) => {
              setInput(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            onKeyDown={handleKeyDown}
          />
        </div>

        <div className="qa-chat__actions">
          <p className="qa-chat__hint">{t.emptyHint}</p>
          <div className="section-bar__actions">
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn--quiet btn--compact"
                disabled={isBusy}
                onClick={() => {
                  setMessages([]);
                  setErrorMsg('');
                }}
              >
                {t.clearBtn}
              </button>
            )}
            <button
              type="submit"
              className="btn btn--primary"
              disabled={isBusy || input.trim().length < 2}
            >
              <BastingSpinner active={sending} />
              <span>{sending ? t.sendingBtn : t.sendBtn}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p id="qa-chat-error" className="field-help field-help--error" role="alert">
            {errorMsg}
          </p>
        )}
      </form>
    </>
  );

  if (embedded) {
    return (
      <div className="qa-chat qa-chat--embedded" aria-label={t.title}>
        {content}
      </div>
    );
  }

  return (
    <section className="entry qa-chat" aria-labelledby="qa-chat-heading">
      <div className="entry__head">
        <h2 id="qa-chat-heading" className="entry__title">
          {t.title}
        </h2>
        <span className="num entry__tag">{t.tag}</span>
      </div>

      <div className="notebook qa-chat__body">{content}</div>
    </section>
  );
}
