import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ShoppingCart, Boxes, AlertOctagon, ArrowRight, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { SearchResultItem } from '../types';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string, queryParam?: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const resp = await api.globalSearch(query.trim());
        setResults(resp.results);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/70 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-2xl bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-800 space-x-3">
          <Search className="w-5 h-5 text-sky-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type an Order # (e.g. 1042), SKU (e.g. SKU-101), or Exception..."
            className="flex-1 bg-transparent border-none text-slate-100 placeholder-slate-500 focus:outline-none text-base"
          />
          {loading && <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[420px] overflow-y-auto p-3 space-y-1.5">
          {!query.trim() ? (
            <div className="text-center py-10">
              <p className="text-sm text-slate-400">Quick suggestions</p>
              <div className="flex flex-wrap justify-center gap-2 mt-3">
                {['ORD-1042', 'SKU-101', 'SKU-221', 'Zone B Delay', 'Critical Stock'].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setQuery(suggestion)}
                    className="px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs text-sky-400 hover:border-sky-500/40 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 && !loading ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              No matching orders, SKUs, or exceptions found for "{query}".
            </div>
          ) : (
            results.map((item) => {
              const Icon =
                item.category === 'Order' ? ShoppingCart :
                item.category === 'Product' ? Boxes : AlertOctagon;

              return (
                <div
                  key={`${item.category}-${item.id}`}
                  onClick={() => {
                    if (item.category === 'Order') onNavigate('orders', item.id);
                    else if (item.category === 'Product') onNavigate('inventory', item.title.split(' ')[0]);
                    else if (item.category === 'Exception') onNavigate('exceptions', item.id);
                    onClose();
                  }}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/60 hover:border-sky-500/40 cursor-pointer transition-all group"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-sky-400">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-sky-400 uppercase tracking-wider">{item.category}</span>
                        <span className="text-sm font-semibold text-white truncate">{item.title}</span>
                      </div>
                      <p className="text-xs text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                      {item.badge}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition-colors" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-950 border-t border-slate-800/80 text-[11px] text-slate-500 flex justify-between">
          <span>Navigate with mouse or enter</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
