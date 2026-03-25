
import React from 'react';
import { AttachmentState, PersonalityState } from '../types';

interface MikasaHUDProps {
  personality: PersonalityState;
  attachment: AttachmentState;
  activeTasks: string[];
  isLive: boolean;
  isScreenSharing: boolean;
  isMicActive: boolean;
  status: 'standby' | 'listening' | 'thinking' | 'speaking' | 'observing' | 'attentive';
}

const MikasaHUD: React.FC<MikasaHUDProps> = ({ 
  personality, 
  attachment, 
  activeTasks,
  isLive, 
  isScreenSharing, 
  isMicActive,
  status
}) => {
  // Render Background Tasks (Visible even if not Live)
  const taskIndicators = (
     <div className="absolute top-24 right-6 flex flex-col gap-2 items-end z-50 pointer-events-none">
        {activeTasks.map(t => (
           <div key={t} className="glass-card px-4 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-center gap-3 animate-in slide-in-from-right-10 fade-in shadow-[0_0_15px_rgba(244,63,94,0.2)]">
               <div className="relative flex items-center justify-center">
                  <div className="w-2 h-2 bg-rose-500 rounded-full animate-ping absolute"></div>
                  <div className="w-1.5 h-1.5 bg-rose-500 rounded-full relative z-10"></div>
               </div>
               <span className="text-[10px] font-black uppercase tracking-widest text-white">{t}</span>
           </div>
        ))}
     </div>
  );

  const getStatusColor = () => {
    switch (status) {
      case 'listening': return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
      case 'thinking': return 'text-white border-white/30 bg-white/10 animate-pulse';
      case 'speaking': return 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10';
      case 'observing': return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      case 'standby': return 'text-slate-400 border-slate-500/30 bg-slate-500/10';
      default: return 'text-white border-white/30';
    }
  };

  const getMoodColor = (mood: string) => {
    if (['Annoyed', 'Angry'].includes(mood)) return 'text-rose-500';
    if (['Roothna'].includes(mood)) return 'text-purple-500';
    if (['Caring', 'Helpful', 'Soft'].includes(mood)) return 'text-orange-400';
    if (['Excited', 'Professional', 'Playful'].includes(mood)) return 'text-cyan-400';
    return 'text-emerald-500';
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-[60] p-6 flex flex-col justify-between outfit select-none">
      
      {/* Background Tasks Layer - Always Available */}
      {taskIndicators}

      {/* Live Mode HUD Elements */}
      {isLive && (
        <>
          {/* Top HUD: Connection Status */}
          <div className="flex justify-between items-start">
            <div className="glass-card px-5 py-3 rounded-2xl border-l-2 border-l-emerald-500 animate-in fade-in slide-in-from-left-4">
              <div className="flex items-center gap-3 mb-1">
                <div className={`w-1.5 h-1.5 rounded-full ${status === 'listening' ? 'bg-emerald-400' : 'bg-slate-500'} animate-pulse`}></div>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-400">Neural Link Active</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex flex-col">
                  <span className="text-[9px] text-white/30 uppercase tracking-widest font-bold">Signal</span>
                  <span className="text-xs font-black text-white/90">98.2 ms</span>
                </div>
                <div className="w-px h-6 bg-white/10"></div>
                <div className="flex flex-col">
                  <span className="text-[9px] text-white/30 uppercase tracking-widest font-bold">Sync</span>
                  <span className="text-xs font-black text-white/90">{attachment.trustScore}%</span>
                </div>
              </div>
            </div>

            {/* CENTER STATUS PILL */}
            <div className={`glass-card px-8 py-2 rounded-full border flex items-center gap-3 animate-in fade-in zoom-in duration-300 ${getStatusColor()}`}>
              <div className={`w-2 h-2 rounded-full ${status === 'thinking' ? 'bg-white' : 'bg-current'} ${status !== 'standby' ? 'animate-ping' : ''}`}></div>
              <span className="text-xs font-black uppercase tracking-[0.3em]">{status}</span>
            </div>

            <div className="glass-card px-5 py-3 rounded-2xl text-right animate-in fade-in slide-in-from-right-4">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-400 mb-1">Modality Matrix</div>
              <div className="flex items-center gap-3 justify-end text-white/60">
                <i className={`fa-solid fa-microphone-lines text-xs ${isMicActive ? 'text-emerald-400 animate-pulse' : 'opacity-20'}`}></i>
                <i className={`fa-solid fa-video text-xs ${!isScreenSharing ? 'text-emerald-400' : 'opacity-20'}`}></i>
                <i className={`fa-solid fa-desktop text-xs ${isScreenSharing ? 'text-emerald-400' : 'opacity-20'}`}></i>
              </div>
            </div>
          </div>

          {/* Bottom HUD: Emotional Resonance */}
          <div className="flex justify-between items-end">
            <div className="glass-card px-5 py-3 rounded-2xl animate-in fade-in slide-in-from-bottom-4">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-white/20 mb-2">Internal Monologue</div>
              <p className="text-xs italic text-white/60 max-w-xs leading-relaxed">
                "{personality.internalMonologue}"
              </p>
            </div>

            <div className="flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-4">
              <div className="glass-card px-4 py-2 rounded-xl flex items-center gap-3">
                 <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Tier</span>
                 <span className="text-xs font-black text-white">{attachment.tier}</span>
              </div>
              <div className="glass-card px-4 py-2 rounded-xl flex items-center gap-3">
                 <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Resonance</span>
                 <span className={`text-xs font-black ${getMoodColor(personality.mood)}`}>{personality.mood}</span>
              </div>
            </div>
          </div>
          
          {/* Decorative Corner Borders */}
          <div className="absolute top-0 left-0 w-16 h-16 border-t-2 border-l-2 border-white/5 rounded-tl-3xl"></div>
          <div className="absolute top-0 right-0 w-16 h-16 border-t-2 border-r-2 border-white/5 rounded-tr-3xl"></div>
          <div className="absolute bottom-0 left-0 w-16 h-16 border-b-2 border-l-2 border-white/5 rounded-bl-3xl"></div>
          <div className="absolute bottom-0 right-0 w-16 h-16 border-b-2 border-r-2 border-white/5 rounded-br-3xl"></div>
        </>
      )}
    </div>
  );
};

export default MikasaHUD;