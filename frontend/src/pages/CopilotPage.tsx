import React, { useState, useRef, useEffect } from 'react';
import {
  Bot, Send, Sparkles, User as UserIcon,
  Layers, ArrowRight, ShieldCheck, RefreshCw, Loader2
} from 'lucide-react';
import { api } from '../services/api';
import { CopilotResponse } from '../types';

interface Message {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  sources?: string[];
  suggestedActions?: Array<{ label: string; action: string }>;
  timestamp: string;
}

interface CopilotPageProps {
  onNavigateTab: (tab: string, param?: string) => void;
}

export const CopilotPage: React.FC<CopilotPageProps> = ({ onNavigateTab }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init-1',
      sender: 'copilot',
      text: "👋 Welcome to **SmartStock Copilot**. I have real-time access to the live SQLite warehouse database, priority algorithms, and zone telemetry. Ask me anything about order prioritization, inventory shortages, specific order delays (e.g. #1042), or bottleneck remediation.",
      sources: ['SQLite Live DB (warehouse.db)', 'Deterministic Priority Engine', 'Bottleneck Telemetry'],
      timestamp: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const samplePrompts = [
    "Why is Order #1042 delayed?",
    "Which orders should I process first?",
    "Which products need reordering?",
    "What are today's critical exceptions?",
    "Which warehouse zone is the bottleneck?",
    "What happens if SKU-221 loses 10 units?"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (questionText?: string) => {
    const q = (questionText || input).trim();
    if (!q || loading) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const resp: CopilotResponse = await api.askCopilot(q);
      const copilotMsg: Message = {
        id: `copilot-${Date.now()}`,
        sender: 'copilot',
        text: resp.answer,
        sources: resp.sources_used,
        suggestedActions: resp.suggested_actions,
        timestamp: resp.timestamp
      };
      setMessages((prev) => [...prev, copilotMsg]);
    } catch (err: any) {
      const errorMsg: Message = {
        id: `err-${Date.now()}`,
        sender: 'copilot',
        text: `⚠️ Error fetching grounded facts: ${err.message}`,
        timestamp: new Date().toISOString()
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto h-[calc(100vh-5rem)] flex flex-col space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-tr from-sky-500 to-cyan-400 text-slate-950 shadow-lg shadow-sky-500/20">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center space-x-2">
              <span>SmartStock Copilot</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold font-mono">
                DB-GROUNDED
              </span>
            </h1>
            <p className="text-xs text-slate-400">Context-aware AI decision assistant grounded in live SQLite facts.</p>
          </div>
        </div>
      </div>

      {/* Suggestion Pills */}
      <div className="flex flex-wrap gap-2 py-1">
        {samplePrompts.map((prompt) => (
          <button
            key={prompt}
            onClick={() => handleSend(prompt)}
            className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/40 text-xs text-slate-300 hover:text-sky-300 transition-all flex items-center space-x-1.5"
          >
            <Sparkles className="w-3 h-3 text-sky-400" />
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start space-x-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.sender === 'copilot' && (
              <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center flex-shrink-0 text-sky-400">
                <Bot className="w-4 h-4" />
              </div>
            )}

            <div
              className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed space-y-2.5 ${
                msg.sender === 'user'
                  ? 'bg-sky-500 text-slate-950 font-medium ml-12'
                  : 'bg-slate-900/90 border border-slate-800 text-slate-200 mr-12'
              }`}
            >
              <div className="whitespace-pre-wrap font-sans">
                {msg.text.split('\n').map((line, idx) => {
                  if (line.startsWith('• ') || line.startsWith('* ')) {
                    return <li key={idx} className="ml-4 my-1 list-disc">{line.slice(2)}</li>;
                  }
                  return <p key={idx} className="my-1">{line}</p>;
                })}
              </div>

              {/* Citations & Sources */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-500">Sources:</span>
                  {msg.sources.map((src, i) => (
                    <span key={i} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {src}
                    </span>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {msg.suggestedActions.map((action, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        if (action.action.includes('orders')) onNavigateTab('orders');
                        else if (action.action.includes('inventory')) onNavigateTab('inventory');
                        else if (action.action.includes('exceptions')) onNavigateTab('exceptions');
                        else if (action.action.includes('simulator')) onNavigateTab('simulator');
                        else if (action.action.includes('allocation')) onNavigateTab('allocation');
                        else if (action.action.includes('analytics')) onNavigateTab('analytics');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-[11px] font-semibold flex items-center space-x-1 transition-colors"
                    >
                      <span>{action.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {msg.sender === 'user' && (
              <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center flex-shrink-0 text-slate-300">
                <UserIcon className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
              <span>Querying live SQLite facts and calculating heuristics...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center space-x-2 p-2 rounded-2xl bg-slate-900/80 border border-slate-800 focus-within:border-sky-500/50 transition-all"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Copilot about order statuses, inventory stockouts, exceptions, or bottlenecks..."
          className="flex-1 bg-transparent px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="p-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
