import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, ChevronDown, ChevronUp, Database, Cpu } from 'lucide-react';
import { api, getApiError } from '../api/client';
import { formatCurrency } from '../utils/format';

const SUGGESTIONS = [
  'Give me my cash flow summary',
  'Am I over budget anywhere?',
  'What are my recurring subscriptions?',
  'Show suspicious anomalies',
  'What was my highest expense?',
  'Who are my top merchants?',
];

export default function AskAI({ health, triggerToast }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: 'Hi! I am your **FinSight AI Copilot**. I combine exact SQL/Python financial aggregations with semantic **FAISS vector retrieval** so every answer stays grounded in your real ledger.',
      sources: [],
      computedMetrics: [],
      engine: health?.llm_configured ? health.llm_model : 'local-hybrid-engine',
      confidence: 1.0,
    },
  ]);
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
      triggerToast(getApiError(err, 'Failed to query AI copilot.'), 'error');
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Sorry, I ran into an issue analyzing your ledger. Please try again.',
          sources: [],
          computedMetrics: [],
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const renderBoldText = (text) =>
    text.split('**').map((part, idx) =>
      idx % 2 === 1 ? (
        <strong key={idx} className="font-semibold text-indigo-700 dark:text-indigo-300">
          {part}
        </strong>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] max-w-4xl mx-auto animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4 shrink-0">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Sparkles className="text-indigo-500" size={26} />
            Ask AI Copilot
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Hybrid SQL aggregations + FAISS semantic search with cited ledger evidence.
          </p>
        </div>
        <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/30">
          <Cpu size={13} />
          {health?.llm_configured ? `LLM: ${health.llm_model}` : 'Local Hybrid Engine'}
        </span>
      </div>

      {/* Chat card */}
      <div className="flex-1 min-h-0 surface-card flex flex-col overflow-hidden mb-3">
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm shadow-sm'
                    : msg.isError
                      ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-bl-sm'
                      : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                }`}
              >
                <div className="whitespace-pre-line">{msg.sender === 'user' ? msg.text : renderBoldText(msg.text)}</div>

                {msg.sender === 'ai' && !msg.isError && (msg.computedMetrics?.length > 0 || msg.sources?.length > 0) && (
                  <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
                    {msg.computedMetrics?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Database size={12} className="text-slate-400 mr-0.5" />
                        {msg.computedMetrics.map((m) => (
                          <span
                            key={m}
                            className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.sources?.length > 0 && (
                      <div>
                        <button
                          onClick={() => setExpandedSources((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          {expandedSources[idx] ? 'Hide' : 'View'} {msg.sources.length} Cited Sources
                          {msg.confidence < 1 && ` · ${Math.round(msg.confidence * 100)}% match`}
                          {expandedSources[idx] ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>

                        {expandedSources[idx] && (
                          <div className="mt-2 max-h-44 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                            {msg.sources.map((src) => (
                              <div key={`${src.transaction_id}-${src.date}`} className="px-3 py-2 flex justify-between gap-3">
                                <div>
                                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                                    {src.merchant} <span className="font-normal text-slate-400">({src.date})</span>
                                  </p>
                                  <p className="text-[10px] text-slate-400">{src.description || src.category}</p>
                                </div>
                                <span
                                  className={`font-mono font-semibold tabular shrink-0 ${
                                    src.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'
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
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '120ms' }} />
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '240ms' }} />
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Running SQL aggregations & FAISS search...
                </span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex gap-2.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about cash flow, budgets, subscriptions, anomalies, or any category..."
            disabled={loading}
            className="input-field"
          />
          <button type="submit" disabled={loading || !question.trim()} className="btn-primary px-4 shrink-0">
            <Send size={16} />
          </button>
        </form>
      </div>

      {/* Prompt chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => sendMessage(s)}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
