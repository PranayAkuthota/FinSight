import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, ChevronDown, ChevronUp } from 'lucide-react';
import { api, getApiError } from '../api/client';
import { formatCurrency } from '../utils/format';

const SUGGESTIONS = [
  'Cash flow summary',
  'Am I over budget anywhere?',
  'Recurring subscriptions',
  'Flagged anomalies',
  'Highest expense',
  'Top merchants',
];

export default function AskAI({ health, triggerToast }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedSources, setExpandedSources] = useState({});
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (overrideText) => {
    const queryText = (overrideText || question).trim();
    if (!queryText || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: queryText }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.post('/api/chat', { question: queryText });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: res.data.answer,
          sources: res.data.sources || [],
          computedMetrics: res.data.computed_metrics || [],
          engine: res.data.engine || 'local-hybrid-engine',
          confidence: res.data.confidence_score ?? 0.9,
        },
      ]);
    } catch (err) {
      triggerToast(getApiError(err, 'Could not analyze your question.'), 'error');
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: 'Something went wrong while querying your ledger. Please try again.', isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const renderBoldText = (text) =>
    text.split('**').map((part, idx) =>
      idx % 2 === 1 ? (
        <strong key={idx} className="font-semibold text-zinc-900 dark:text-white">
          {part}
        </strong>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );

  return (
    <div className="flex flex-col h-[calc(100vh-7.25rem)] max-w-3xl mx-auto animate-fadeIn">
      <div className="flex items-end justify-between gap-4 mb-4 shrink-0">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">Assistant</h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
            Grounded answers from your transactions, budgets, and flagged charges
          </p>
        </div>
        <span className="text-[11px] font-mono text-zinc-400 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0">
          {health?.llm_configured ? health.llm_model : 'local engine'}
        </span>
      </div>

      {/* Conversation */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-5 pb-4 pr-1">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-5">
            <div className="space-y-1.5">
              <p className="text-[15px] font-medium text-zinc-900 dark:text-zinc-100">
                What would you like to check?
              </p>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 max-w-sm">
                Ask about monthly totals, specific categories, budget status, recurring charges, or anomalies.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-lg">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-white transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-[13px] leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-medium'
                    : msg.isError
                      ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                      : 'surface-card text-zinc-700 dark:text-zinc-200'
                }`}
              >
                <div className="whitespace-pre-line">{msg.sender === 'user' ? msg.text : renderBoldText(msg.text)}</div>

                {msg.sender === 'ai' && !msg.isError && msg.sources?.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                    <button
                      onClick={() => setExpandedSources((p) => ({ ...p, [idx]: !p[idx] }))}
                      className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
                    >
                      {msg.sources.length} referenced transactions
                      {expandedSources[idx] ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>

                    {expandedSources[idx] && (
                      <div className="max-h-40 overflow-y-auto rounded-lg border border-zinc-100 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 text-[12px]">
                        {msg.sources.map((src) => (
                          <div key={`${src.transaction_id}-${src.date}`} className="px-3 py-1.5 flex justify-between gap-3">
                            <span className="text-zinc-700 dark:text-zinc-300 truncate">
                              {src.merchant} <span className="text-zinc-400 font-mono text-[11px]">{src.date}</span>
                            </span>
                            <span
                              className={`font-mono tabular shrink-0 ${
                                src.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'
                              }`}
                            >
                              {formatCurrency(src.amount, { showSign: true })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="surface-card inline-flex items-center gap-2 px-3.5 py-2.5 text-[12px] text-zinc-400">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-pulse" />
            Checking ledger...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="surface-card p-1.5 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about your finances..."
          disabled={loading}
          className="flex-1 bg-transparent px-3 py-2 text-[13px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center hover:bg-zinc-700 dark:hover:bg-white transition disabled:opacity-30 shrink-0"
          aria-label="Send"
        >
          <ArrowUp size={15} />
        </button>
      </form>
    </div>
  );
}
