import React from 'react';
import { AppView } from '../types';
import { useMikasaState } from '../hooks/useMikasaState';

interface SidebarProps {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  isOpen: boolean;
  toggleSidebar: () => void;
  currentUser: { name: string; initial: string };
  onLogout: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeView, setActiveView, isOpen, toggleSidebar }) => {
  const { state, attachment } = useMikasaState();

  const navItems: { id: AppView; label: string; icon: string }[] = [
    { id: 'command', label: 'Mikasa AI', icon: 'fa-brain-circuit' },
    { id: 'voice', label: 'Neural Link', icon: 'fa-microphone' },
    { id: 'image', label: 'Vision Forge', icon: 'fa-wand-magic-sparkles' },
    { id: 'video', label: 'Reality Studio', icon: 'fa-film' },
    { id: 'camera', label: 'Visual Sensor', icon: 'fa-eye' },
  ];
  
  // FIX: Explicitly type `settingsItem` to ensure its `id` conforms to `AppView`.
  const settingsItem: { id: AppView; label: string; icon: string } = { id: 'settings', label: 'Settings', icon: 'fa-sliders' };

  return (
    <aside className={`fixed lg:static z-40 h-full w-72 bg-[#0A0A0B] transition-all duration-500 ease-out flex flex-col border-r border-white/5 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:hidden lg:w-0'}`}>
      <div className="p-6 flex flex-col h-full space-y-10">
        
        {/* Brand/Status */}
        <div className="flex items-center gap-4 px-2">
          <div className="w-10 h-10 bg-white text-black rounded-2xl flex items-center justify-center font-black outfit text-lg shadow-[0_0_20px_rgba(255,255,255,0.2)]">M</div>
          <div className="flex flex-col">
            <span className="outfit text-sm font-extrabold tracking-tight text-white/90">MIKASA SYSTEM</span>
            <span className="outfit text-[9px] font-black text-emerald-500 uppercase tracking-widest">{state.mood}</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-2">
          <p className="px-3 text-[10px] font-black text-white/20 uppercase tracking-[0.3em] mb-6" id="operations-label">Operations</p>
          <div role="navigation" aria-labelledby="operations-label">
            {navItems.map((item) => (
              <button 
                key={item.id} 
                onClick={() => { setActiveView(item.id); if (window.innerWidth < 1024) toggleSidebar(); }} 
                className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all outfit font-bold text-xs tracking-tight ${activeView === item.id ? 'bg-white/5 text-white shadow-sm border border-white/5' : 'text-white/30 hover:text-white hover:bg-white/[0.02]'}`}
                aria-current={activeView === item.id ? 'page' : undefined}
              >
                <i className={`fa-solid ${item.icon} text-sm w-6 text-center ${activeView === item.id ? 'text-emerald-400' : ''}`}></i>
                <span>{item.label}</span>
              </button>
            ))}
             <button 
                key={settingsItem.id} 
                onClick={() => { setActiveView(settingsItem.id); if (window.innerWidth < 1024) toggleSidebar(); }} 
                className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all outfit font-bold text-xs tracking-tight ${activeView === settingsItem.id ? 'bg-white/5 text-white shadow-sm border border-white/5' : 'text-white/30 hover:text-white hover:bg-white/[0.02]'}`}
                aria-current={activeView === settingsItem.id ? 'page' : undefined}
              >
                <i className={`fa-solid ${settingsItem.icon} text-sm w-6 text-center ${activeView === settingsItem.id ? 'text-emerald-400' : ''}`}></i>
                <span>{settingsItem.label}</span>
              </button>
          </div>
        </nav>

        {/* Bond Intelligence */}
        <div className="mt-auto space-y-6">
           <div className="p-5 glass-card rounded-[2rem] border border-white/5">
              <div className="flex justify-between items-center mb-4">
                 <span className="outfit text-[9px] font-black text-white/20 uppercase tracking-widest" id="bond-tier-label">Bond Tier</span>
                 <span className="outfit text-[9px] font-black text-emerald-500 uppercase tracking-widest">{attachment.tier}</span>
              </div>
              <div role="progressbar" aria-labelledby="bond-tier-label" aria-valuenow={attachment.trustScore} aria-valuemin={0} aria-valuemax={100} className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                 <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${attachment.trustScore}%` }}></div>
              </div>
              <p className="mt-4 text-[10px] text-white/40 leading-relaxed font-medium outfit">Our link is currently {attachment.trustScore}% established. Every interaction deepens the connection.</p>
           </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
