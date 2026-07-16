import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, Sparkles, AlertCircle, ChevronDown, ChevronUp, BarChart2 } from 'lucide-react';
import axios from 'axios';

export default function AskAI({ triggerToast }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: "Hello! I am your FinSight AI assistant. You can ask me questions about your transaction ledger. For example, try asking about expenses, categories, or anomalies.",
      sources: [],
      confidence: 1.0
    }
  ]);
  const [loading, setLoading] = useState(false);
  const [expandedSources, setExpandedSources] = useState({});
  const messagesEndRef = useRef(null);

  const suggestions = [
    "What was the highest expense last month?",
    "Show suspicious transactions.",
    "How much did I spend on food?",
    "What are the top merchants?"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (textToSend) => {
    const queryText = textToSend || question;
    if (!queryText.trim()) return;

    // Add user message
    setMessages(prev => [...prev, { sender: 'user', text: queryText }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await axios.post("/api/chat", { question: queryText });
      setMessages(prev => [...prev, {
        sender: 'ai',
        text: res.data.answer,
        sources: res.data.sources,
        confidence: res.data.confidence_score
      }]);
    } catch (err) {
      const errMsg = err.response?.data?.detail || "Could not retrieve AI response.";
      triggerToast(errMsg, "error");
      setMessages(prev => [...prev, {
        sender: 'ai',
        text: "Sorry, I encountered an error searching the knowledge base. Please check backend log details.",
        sources: [],
        confidence: 0.0,
        isError: true
      }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleSources = (index) => {
    setExpandedSources(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const renderConfidenceBadge = (score) => {
    if (score === 1.0) return null;
    let color = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25';
    let label = 'High Confidence';
    if (score < 0.75 && score >= 0.6) {
      color = 'text-amber-400 bg-amber-500/10 border-amber-500/25';
      label = 'Moderate Confidence';
    } else if (score < 0.6) {
      color = 'text-red-400 bg-red-500/10 border-red-500/25';
      label = 'Low Confidence';
    }
    return (
      <div className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${color}`}>
        <Sparkles size={12} />
        <span>{label} ({(score * 100).toFixed(0)}%)</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-4xl mx-auto animate-fadeIn">
      {/* Header */}
      <div className="mb-6 shrink-0">
        <h2 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
          <MessageSquare className="text-blue-500" />
          <span>Ask AI Financial Insights</span>
        </h2>
        <p className="text-gray-400 mt-1">Retrieval-Augmented Generation (RAG) search powered by FAISS and LLM context extraction.</p>
      </div>

      {/* Chat Display Area */}
      <div className="flex-1 min-h-0 glass-card rounded-2xl flex flex-col border border-darkBorder mb-4">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, index) => (
            <div 
              key={index} 
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              {/* Message Bubble */}
              <div 
                className={`max-w-[85%] rounded-2xl px-5 py-4 text-sm leading-relaxed border ${
                  msg.sender === 'user' 
                    ? 'bg-blue-600 border-blue-500 text-white font-medium shadow-lg shadow-blue-500/10 rounded-tr-none' 
                    : msg.isError
                      ? 'bg-red-500/10 border-red-500/20 text-red-300 rounded-tl-none'
                      : 'bg-darkCard border-darkBorder text-gray-100 rounded-tl-none'
                }`}
              >
                {/* Text formatting - handle basic markdown bold formatting */}
                <div className="whitespace-pre-line">
                  {msg.text.split('**').map((part, i) => i % 2 === 1 ? <strong key={i} className="text-blue-400 font-bold">{part}</strong> : part)}
                </div>

                {/* Sources & Confidence Drawer (AI Messages only) */}
                {msg.sender === 'ai' && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-darkBorder space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {renderConfidenceBadge(msg.confidence)}
                      <button 
                        onClick={() => toggleSources(index)}
                        className="text-xs font-semibold text-gray-400 hover:text-white flex items-center gap-1 transition"
                      >
                        <span>{expandedSources[index] ? 'Hide' : 'Show'} Context Sources ({msg.sources.length})</span>
                        {expandedSources[index] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>

                    {expandedSources[index] && (
                      <div className="mt-2 text-xs text-gray-400 max-h-48 overflow-y-auto space-y-2 pr-2 bg-darkBg/30 p-3 rounded-lg border border-darkBorder">
                        {msg.sources.map((src, sIdx) => (
                          <div key={sIdx} className="flex justify-between items-start gap-4 border-b border-darkBorder/50 pb-2 last:border-0 last:pb-0">
                            <div>
                              <p className="font-semibold text-gray-300">{src.merchant} <span className="text-[10px] text-gray-500">({src.date})</span></p>
                              {src.description && <p className="text-[10px] italic text-gray-500 mt-0.5">{src.description}</p>}
                            </div>
                            <span className={`font-mono font-semibold ${src.amount > 0 ? 'text-emerald-400' : 'text-gray-300'}`}>
                              {src.amount > 0 ? `+$${src.amount.toFixed(2)}` : `-$${Math.abs(src.amount).toFixed(2)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex flex-col items-start">
              <div className="bg-darkCard border border-darkBorder rounded-2xl rounded-tl-none px-5 py-4 ai-pulse">
                <div className="flex items-center gap-3">
                  <div className="flex space-x-1.5">
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                  <span className="text-xs text-gray-500 font-semibold tracking-wider uppercase">Querying FAISS Index...</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-darkBorder bg-darkCard/40 shrink-0">
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(); }} 
            className="flex gap-3"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about highest expense, anomalies, or total spending..."
              disabled={loading}
              className="flex-1 bg-darkBg border border-darkBorder rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition text-white placeholder-gray-500"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition disabled:opacity-40"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </div>

      {/* Suggested Questions */}
      <div className="shrink-0 flex items-center gap-2 overflow-x-auto pb-2">
        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider whitespace-nowrap mr-2">Try asking:</span>
        {suggestions.map((sug, sIdx) => (
          <button
            key={sIdx}
            onClick={() => handleSend(sug)}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-xs font-medium bg-darkCard border border-darkBorder text-gray-400 hover:text-white hover:border-gray-600 transition whitespace-nowrap"
          >
            {sug}
          </button>
        ))}
      </div>
    </div>
  );
}
