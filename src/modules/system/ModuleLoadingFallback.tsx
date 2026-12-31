import React from 'react';
import { Loader2 } from 'lucide-react';

export const ModuleLoadingFallback: React.FC = () => (
  <div className="flex min-h-[280px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-8 text-slate-500 shadow-xs">
    <Loader2 className="h-6 w-6 animate-spin text-[#163A6C]" />
    <span className="text-sm font-medium">Memuat modul...</span>
  </div>
);
