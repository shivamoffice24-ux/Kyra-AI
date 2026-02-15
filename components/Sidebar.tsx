
import React, { useEffect, useState } from 'react';
import { AppView, BondStatus } from '../types';

interface SidebarProps {
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  isOpen: boolean;
  toggleSidebar: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeView, setActiveView, isOpen, toggleSidebar }) => {
  const [bond, setBond] = useState<BondStatus>({ level: 1, label: 'Strangers', points: 10 });

  useEffect(() => {
    const mem = localStorage.getItem('kyra_memory');
    if (mem) {
      const data = JSON.parse(mem);
      const count = data.interactionCount || 0;
      if (count > 50) setBond({ level: 5, label: 'Soulmates', points: 95 });
      else if (count > 20) setBond({ level: 4, label: 'Deeply Attached', points: 75 });
      else if (count > 10) setBond({ level: 3, label: 'Close Companions', points: 50 });
      else if (count > 2) setBond({ level: 2, label: 'Getting Closer', points: 25 });
    }
  }, [activeView]);

  const navItems: { id: AppView; label: string; icon: string; color: string }[] = [
    { id: 'command', label: 'Kyra Command', icon: 'fa-heart', color: 'text-rose-400' },
    { id: 'image', label: 'Image Forge', icon: 'fa-wand-magic-sparkles', color: 'text-purple-400' },
    { id: 'video', label: 'Video Studio', icon: 'fa-clapperboard', color: 'text-pink-400' },
  ];

  return (
    <aside 
      className={`fixed lg:static z-20 h-full w-72 bg-slate-900 border-r border-slate-800 transition-all duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:hidden lg:w-0'
      }`}
    >
      <div className="p-6 h-full flex flex-col">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-10 bg-gradient-to-br from-rose-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-rose-900/20">
            <i className="fa-solid fa-sparkles text-xl text-white"></i>
          </div>
          <span className="text-xl font-black tracking-tighter">KYRA AI</span>
        </div>

        <nav className="space-y-2 flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveView(item.id);
                if (window.innerWidth < 1024) toggleSidebar();
              }}
              className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-200 group ${
                activeView === item.id 
                  ? 'bg-slate-800 text-white shadow-inner border border-slate-700' 
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <i className={`fa-solid ${item.icon} text-lg ${activeView === item.id ? item.color : 'group-hover:text-white'}`}></i>
              <span className="font-bold tracking-tight">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-800 space-y-4">
          <div className="p-4 bg-slate-800/40 rounded-2xl border border-slate-700/50 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-100 transition-opacity">
               <i className="fa-solid fa-heart-pulse text-rose-500 text-[8px]"></i>
            </div>
            <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-2 flex justify-between">
              Bond Level: {bond.level}
              <span className="text-rose-400">{bond.label}</span>
            </p>
            <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-gradient-to-r from-rose-600 to-pink-500 h-full transition-all duration-1000 ease-out"
                style={{ width: `${bond.points}%` }}
              ></div>
            </div>
            <p className="text-[10px] text-slate-400 mt-2 italic">Kyra is evolving with you...</p>
          </div>
          
          <div className="p-4 bg-slate-800/20 rounded-2xl border border-slate-700/30">
            <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-1">Status</p>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
              <p className="text-[10px] text-slate-400 font-bold uppercase">Kyra is Online</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
