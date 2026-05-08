/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  PriorityItem, 
  DashboardMetrics 
} from '../types';
import { 
  Clock, 
  AlertCircle, 
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { ScrollArea } from './ui/scroll-area';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from './ui/select';

// Mock initial data
const INITIAL_DATA: PriorityItem[] = [
  {
    id: '1',
    label: 'A260419000001',
    arrivalTime: new Date(Date.now() - 1000 * 60 * 15),
    producedAt: new Date(Date.now() - 1000 * 60 * 60), 
    hoursRemaining: 8.5,
    derivative: '1,2',
    type: 'sensor'
  },
  {
    id: '2',
    label: 'A260419000002',
    arrivalTime: new Date(Date.now() - 1000 * 60 * 5),
    producedAt: new Date(Date.now() - 1000 * 60 * 30),
    hoursRemaining: 12.0,
    derivative: '-0,5',
    type: 'automated'
  },
  {
    id: '3',
    label: 'A260419000003',
    arrivalTime: new Date(Date.now() - 1000 * 60 * 60),
    producedAt: new Date(Date.now() - 1000 * 60 * 120),
    hoursRemaining: null,
    derivative: '0,1',
    type: 'automated'
  },
  {
    id: '4',
    label: 'A260419000004',
    arrivalTime: new Date(Date.now() - 1000 * 60 * 2),
    producedAt: new Date(Date.now() - 1000 * 60 * 10),
    hoursRemaining: 5.0,
    derivative: '0',
    type: 'manual'
  }
];

export default function Dashboard() {
  const [items, setItems] = useState<PriorityItem[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('priority_items');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          return parsed.map((item: any) => ({
            ...item,
            arrivalTime: new Date(item.arrivalTime),
            producedAt: new Date(item.producedAt)
          }));
        } catch (e) {
          console.error("Failed to parse local storage", e);
        }
      }
    }
    return INITIAL_DATA;
  });

  useEffect(() => {
    localStorage.setItem('priority_items', JSON.stringify(items));
  }, [items]);
  const [now, setNow] = useState(new Date());
  const [arrivalMode, setArrivalMode] = useState<'now' | 'manual'>('now');
  const [formDefaultTime, setFormDefaultTime] = useState(format(new Date(), 'HH:mm'));

  // Update current time every second for sorting/display
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getDynamicRemainingHours = (item: PriorityItem, currentTime: Date): number | null => {
    if (item.hoursRemaining === null) return null;
    
    const startTime = new Date(item.producedAt).getTime();
    const deadline = startTime + (item.hoursRemaining * 60 * 60 * 1000);
    const remainingMs = deadline - currentTime.getTime();
    
    return remainingMs / (60 * 60 * 1000);
  };

  const calculatePriorityScore = (item: PriorityItem, currentTime: Date) => {
    const currentRemaining = getDynamicRemainingHours(item, currentTime);
    if (currentRemaining === null) return 0;
    
    // Parse derivative string for calculation
    const derivValue = parseFloat(item.derivative.replace(',', '.'));
    const safeDeriv = isNaN(derivValue) ? 0 : derivValue;

    // Score logic revised: item and time remaining. 
    // Closer to 0 hours = Higher Score.
    const timeBasedScore = Math.max(0, 100 - (currentRemaining * 4));
    const derivativeImpact = Math.abs(safeDeriv) * 10;
    return Math.min(100, timeBasedScore + derivativeImpact);
  };

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      const remA = getDynamicRemainingHours(a, now);
      const remB = getDynamicRemainingHours(b, now);

      // Priority 1: Items with remaining time come before null
      if (remA !== null && remB === null) return -1;
      if (remA === null && remB !== null) return 1;
      
      // If both have time, sort by time (less time = higher)
      if (remA !== null && remB !== null) {
        if (Math.abs(remA - remB) > 0.001) {
          return remA - remB;
        }
      }
      
      // Fallback: priority score
      const scoreA = calculatePriorityScore(a, now);
      const scoreB = calculatePriorityScore(b, now);
      return scoreB - scoreA;
    });
  }, [items, now]);

  const metrics = useMemo<DashboardMetrics>(() => {
    return {
      totalItems: items.length,
      averagePriority: items.reduce((acc, item) => acc + calculatePriorityScore(item, now), 0) / (items.length || 1),
      criticalCount: items.filter(item => {
        const rem = getDynamicRemainingHours(item, now);
        return rem !== null && rem < 0.5;
      }).length
    };
  }, [items, now]);

  const addItem = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    // Handle "nicht relevant"
    const timeRelevance = formData.get('timeRelevance') as string;
    let hours: number | null = null;
    
    if (timeRelevance === 'relevant') {
      const rawHours = formData.get('hoursRemaining') as string;
      hours = parseFloat(rawHours.replace(',', '.'));
      if (isNaN(hours)) hours = 1.0;
    }
    
    const rawDeriv = formData.get('derivative') as string;

    // Handle Arrival Time
    let arrivalTime = new Date();
    if (arrivalMode === 'manual') {
      const manualTime = formData.get('manualTime') as string; // HH:mm
      if (manualTime) {
        const [hh, mm] = manualTime.split(':').map(Number);
        arrivalTime = new Date();
        arrivalTime.setHours(hh, mm, 0, 0);
      }
    }

    const userInputLabel = formData.get('label') as string;
    const defaultLabel = `A${format(new Date(), 'yyMMdd')}xxxxxx`;

    // Handle Produced Time
    let producedAt = new Date();
    const manualProdTime = formData.get('producedAt') as string;
    if (manualProdTime) {
      const [ph, pm] = manualProdTime.split(':').map(Number);
      producedAt = new Date();
      producedAt.setHours(ph, pm, 0, 0);
    }

    const newItem: PriorityItem = {
      id: Math.random().toString(36).substr(2, 9),
      label: userInputLabel || defaultLabel,
      arrivalTime: arrivalTime,
      producedAt: producedAt,
      hoursRemaining: hours,
      derivative: rawDeriv || '0',
      type: formData.get('type') as any || 'automated'
    };
    setItems(prev => [newItem, ...prev]);
    e.currentTarget.reset();
    setFormDefaultTime(format(new Date(), 'HH:mm'));
    setArrivalMode('now');
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Header */}
      <header className="flex justify-between items-center p-5 border-b-2 border-border">
        <div>
          <h1 className="font-serif italic text-2xl m-0 tracking-tight leading-none uppercase">
            Zeitliche Priorisierung & Derivatanalyse
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-[10px] uppercase opacity-50 hover:opacity-100 h-7"
            onClick={() => {
              if (confirm('Alle Daten wirklich zurücksetzen?')) {
                setItems(INITIAL_DATA);
                localStorage.removeItem('priority_items');
              }
            }}
          >
            Reset
          </Button>
          <div className="flex items-center text-[12px] font-bold gap-2">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            LIVE SYSTEM FEED
          </div>
        </div>
      </header>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-border">
        <MetricCard label="Aktive Streams" value={metrics.totalItems.toString().padStart(2, '0')} />
        <MetricCard label="Kritische Events" value={metrics.criticalCount.toString().padStart(2, '0')} status="critical" className="border-r-0" />
      </div>

      <main className="flex-grow flex flex-col md:flex-row overflow-hidden">
        {/* Main List Area */}
        <div className="flex-grow border-r border-border overflow-hidden flex flex-col">
          <ScrollArea className="flex-grow">
            {/* Table Header - hidden on small mobile if needed, or scrollable */}
            <div className="min-w-[600px] grid grid-cols-[130px_100px_100px_80px_1fr] bg-black/5 border-b border-border sticky top-0 z-10">
              <div className="font-serif italic text-[11px] p-3 opacity-70 uppercase">Rang</div>
              <div className="font-serif italic text-[11px] p-3 opacity-70 uppercase truncate">Ankunft</div>
              <div className="font-serif italic text-[11px] p-3 opacity-70 uppercase truncate">Produziert</div>
              <div className="font-serif italic text-[11px] p-3 opacity-70 uppercase">Deriv.</div>
              <div className="font-serif italic text-[11px] p-3 opacity-70 uppercase">fertig bis</div>
            </div>

            <div className="min-w-[600px]">
              <AnimatePresence mode="popLayout">
                {sortedItems.map((item, index) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="grid grid-cols-[130px_100px_100px_80px_1fr] border-b border-border group hover:bg-foreground hover:text-background transition-colors cursor-default"
                  >
                  <div className="p-3 font-mono text-[11px] border-r border-border/50 group-hover:border-background/20 truncate">
                    {item.label}
                  </div>
                  <div className="p-3 font-mono text-[12px] flex flex-col border-r border-border/50 group-hover:border-background/20">
                    {format(item.arrivalTime, 'HH:mm')}
                  </div>
                  <div className="p-3 font-mono text-[12px] flex flex-col border-r border-border/50 group-hover:border-background/20">
                    {format(item.producedAt, 'HH:mm')}
                  </div>
                  <div className="p-3 font-mono text-[12px] border-r border-border/50 group-hover:border-background/20">
                    {(() => {
                      const val = parseFloat(item.derivative.replace(',', '.'));
                      const prefix = (!isNaN(val) && val > 0 && !item.derivative.startsWith('+')) ? '+' : '';
                      return `${prefix}${item.derivative}`;
                    })()}
                  </div>
                  <div className="p-3 font-mono text-[13px] group-hover:border-background/20">
                    {(() => {
                      const rem = getDynamicRemainingHours(item, now);
                      if (rem === null) return <span className="opacity-40">N/A</span>;
                      return (
                        <span className={rem < 0.5 ? 'text-accent font-bold' : ''}>
                          {(() => {
                            const isNegative = rem < 0;
                            const absRem = Math.abs(rem);
                            const h = Math.floor(absRem);
                            const m = Math.round((absRem % 1) * 60);
                            
                            const sign = isNegative ? '-' : '';
                            if (absRem < 0.5) return `${sign}${Math.round(absRem * 60)}m`;
                            return `${sign}${h}h ${m}m`;
                          })()}
                        </span>
                      );
                    })()}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </ScrollArea>
        </div>

        {/* Sidebar */}
        <aside className="w-full md:w-[320px] p-5 flex flex-col gap-8 bg-black/2 overflow-y-auto">
          <section>
            <h3 className="text-[10px] uppercase tracking-widest opacity-100 border-b border-border mb-4 pb-1 font-bold">System Log</h3>
            <div className="space-y-3">
              {sortedItems.slice(0, 5).map(item => (
                <div key={`log-${item.id}`} className="text-[11px] pb-3 border-b border-dotted border-border/40 last:border-0">
                  <span className="opacity-50 font-mono block mb-1">{format(item.arrivalTime, 'HH:mm:ss')}</span>
                  <div className="leading-relaxed">Eingang {item.label}. Analyse stabil.</div>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-auto pt-6 border-t border-border/50">
            <h3 className="text-[10px] uppercase tracking-widest font-bold mb-3">Daten-Injektion</h3>
            <form onSubmit={addItem} className="space-y-3">
              <div className="flex flex-col gap-1">
                <Label className="text-[9px] uppercase opacity-50 px-1">Identifier</Label>
                <Input name="label" placeholder="A260419..." className="h-8 text-[11px] font-mono border-border rounded-none bg-background shadow-none" />
              </div>

              <div className="flex flex-col gap-1">
                <Label className="text-[9px] uppercase opacity-50 px-1">Derivat</Label>
                <Input name="derivative" placeholder="Derivat" className="h-8 text-[11px] font-mono border-border rounded-none bg-background shadow-none" />
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-[9px] uppercase opacity-50 px-1">Ankunft-Modus</Label>
                  <Select value={arrivalMode} onValueChange={(val: any) => setArrivalMode(val)}>
                    <SelectTrigger className="h-8 text-[11px] font-mono border-border rounded-none bg-black/5 hover:bg-black/10 shadow-none transition-colors">
                      <SelectValue placeholder="Modus" />
                    </SelectTrigger>
                    <SelectContent className="rounded-none font-mono bg-neutral-900 text-white border-neutral-800">
                      <SelectItem value="now" className="focus:bg-neutral-800 focus:text-white">Jetzt</SelectItem>
                      <SelectItem value="manual" className="focus:bg-neutral-800 focus:text-white">Manuell</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex flex-col gap-1">
                  <Label className="text-[9px] uppercase opacity-50 px-1">Zeitpunkt</Label>
                  {arrivalMode === 'manual' ? (
                    <Input 
                      name="manualTime" 
                      type="time" 
                      className="h-8 text-[11px] font-mono border-border rounded-none bg-background shadow-none px-2" 
                      required
                    />
                  ) : (
                    <div className="h-8 flex items-center px-2 text-[11px] font-mono bg-black/5 opacity-50 text-foreground/50">
                      {format(now, 'HH:mm')}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-[9px] uppercase opacity-50 px-1">Produziert um</Label>
                  <Select name="prodRelevance" defaultValue="relevant">
                    <SelectTrigger className="h-8 text-[11px] font-mono border-border rounded-none bg-black/5 hover:bg-black/10 shadow-none transition-colors">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent className="rounded-none font-mono bg-neutral-900 text-white border-neutral-800">
                      <SelectItem value="relevant" className="focus:bg-neutral-800 focus:text-white">Relevant</SelectItem>
                      <SelectItem value="not_relevant" className="focus:bg-neutral-800 focus:text-white">N/A</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-[9px] uppercase opacity-50 px-1">Produziert um</Label>
                  <Input 
                    key={`produced-${formDefaultTime}`}
                    name="producedAt" 
                    type="time" 
                    defaultValue={formDefaultTime}
                    className="h-8 text-[11px] font-mono border-border rounded-none bg-background shadow-none px-2" 
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <Label className="text-[9px] uppercase opacity-50 px-1">Fertig bis</Label>
                  <Select name="timeRelevance" defaultValue="relevant">
                    <SelectTrigger className="h-8 text-[11px] font-mono border-border rounded-none bg-black/5 hover:bg-black/10 shadow-none transition-colors">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent className="rounded-none font-mono bg-neutral-900 text-white border-neutral-800">
                      <SelectItem value="relevant" className="focus:bg-neutral-800 focus:text-white">Relevant</SelectItem>
                      <SelectItem value="not_relevant" className="focus:bg-neutral-800 focus:text-white">N/A</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1">
                  <Label className="text-[9px] uppercase opacity-50 px-1">Dauer (h)</Label>
                  <Input name="hoursRemaining" placeholder="1.0" className="h-8 text-[11px] font-mono border-border rounded-none bg-background shadow-none" />
                </div>
              </div>

              <Button type="submit" className="w-full h-8 text-[10px] uppercase tracking-widest rounded-none font-bold">
                Inject Feed
              </Button>
            </form>
          </section>
        </aside>
      </main>
    </div>
  );
}

function MetricCard({ 
  label, 
  value, 
  status = 'default',
  className
}: { 
  label: string; 
  value: string | number; 
  status?: 'default' | 'critical';
  className?: string;
}) {
  const isCritical = status === 'critical' && Number(value) > 0;

  return (
    <div className={`p-4 md:px-5 md:py-4 border-r border-border hover:bg-black/5 transition-colors ${className}`}>
      <div className="text-[10px] uppercase tracking-widest opacity-60 mb-1 font-sans">{label}</div>
      <div className={`font-mono text-2xl font-bold ${isCritical ? 'text-accent' : 'text-foreground'}`}>
        {value}
      </div>
    </div>
  );
}
