
import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './Sidebar';
import ChatInterface from './ChatInterface';
import ImageGenerator from './ImageGenerator';
import VideoGenerator from './VideoGenerator';
import CameraStream from './CameraStream';
import Settings from './Settings';
import LiveKitAssistant from './LiveKitAssistant';
import { AppView } from '../types';

interface AppLayoutProps {
  currentUser: { name: string; initial: string };
  onLogout: () => void;
}

const AppLayout: React.FC<AppLayoutProps> = ({ currentUser, onLogout }) => {
  const [activeView, setActiveView] = useState<AppView>('command');
  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [isUserMenuOpen, setUserMenuOpen] = useState(false);
  
  // State for triggering actions within settings from other views
  const [activeSettingsTab, setActiveSettingsTab] = useState('General');
  const [triggerSpeedTest, setTriggerSpeedTest] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle click outside to close menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node) && !menuButtonRef.current?.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  const requestSpeedTest = () => {
    setActiveView('settings');
    setActiveSettingsTab('Network');
    setTriggerSpeedTest(true);
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      setUserMenuOpen(false);
      menuButtonRef.current?.focus();
    }
  };

  const renderView = () => {
    switch (activeView) {
      case 'command': return <ChatInterface 
                               onRequestSpeedTest={requestSpeedTest} 
                               onStartLiveSession={() => setActiveView('voice')}
                             />;
      case 'image': return <ImageGenerator />;
      case 'video': return <VideoGenerator />;
      case 'camera': return <CameraStream />;
      case 'voice': return <LiveKitAssistant />;
      case 'settings': return <Settings 
                                  onClose={() => setActiveView('command')} 
                                  initialTab={activeSettingsTab}
                                  startSpeedTest={triggerSpeedTest}
                                  onSpeedTestComplete={() => setTriggerSpeedTest(false)}
                                />;
      default: return <ChatInterface onRequestSpeedTest={requestSpeedTest} />;
    }
  };

  return (
      <div className="flex h-screen w-full bg-[#212121] overflow-hidden text-[#ececec]">
        <Sidebar 
          activeView={activeView} 
          setActiveView={setActiveView} 
          isOpen={isSidebarOpen}
          toggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
          currentUser={currentUser}
          onLogout={onLogout}
        />
        
        <main className="flex-1 flex flex-col relative">
          {/* Minimal Header */}
          <header className="h-14 flex items-center justify-between px-4 sticky top-0 z-20">
            <div className="flex items-center gap-2">
              {!isSidebarOpen && (
                <button 
                  onClick={() => setSidebarOpen(true)}
                  className="p-2 hover:bg-white/5 rounded-lg text-white/60 transition-colors"
                  aria-label="Open sidebar"
                >
                  <i className="fa-solid fa-sidebar"></i>
                </button>
              )}
              <div className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 rounded-xl cursor-default group transition-colors">
                 <span className="text-sm font-semibold text-white/90">Mikasa AI</span>
                 <i className="fa-solid fa-chevron-down text-[10px] text-white/30 group-hover:text-white/60"></i>
              </div>
            </div>
            
            <div className="flex items-center gap-4 relative">
               <button className="w-8 h-8 flex items-center justify-center hover:bg-white/5 rounded-lg text-white/60 transition-colors" aria-label="Share session">
                  <i className="fa-solid fa-share-nodes text-sm"></i>
               </button>
               
               {/* User Avatar Trigger */}
               <button 
                 id="user-menu-button"
                 ref={menuButtonRef}
                 onClick={() => setUserMenuOpen(!isUserMenuOpen)}
                 className="flex items-center gap-2 hover:bg-white/5 p-1 pr-2 rounded-full transition-all group"
                 aria-haspopup="true"
                 aria-expanded={isUserMenuOpen}
                 aria-controls="user-menu"
               >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-indigo-800 flex items-center justify-center text-[11px] font-bold shadow-lg ring-2 ring-transparent group-hover:ring-white/10 transition-all">{currentUser.initial}</div>
               </button>

               {/* Settings Dropdown Menu */}
               {isUserMenuOpen && (
                 <div
                   id="user-menu"
                   ref={menuRef}
                   role="menu"
                   aria-orientation="vertical"
                   aria-labelledby="user-menu-button"
                   onKeyDown={handleMenuKeyDown}
                   className="absolute top-12 right-0 w-72 glass-card rounded-2xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-200 origin-top-right"
                 >
                    
                    {/* Menu Header */}
                    <div className="p-4 border-b border-white/5 bg-white/[0.02]">
                       <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-600 to-indigo-800 flex items-center justify-center text-sm font-bold shadow-lg">{currentUser.initial}</div>
                          <div className="flex flex-col text-left">
                             <span className="text-sm font-bold text-white">{currentUser.name}</span>
                             <span className="text-[10px] text-white/40 font-mono">NEURAL-ID-01</span>
                          </div>
                       </div>
                       <div className="mt-3 flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                          <i className="fa-solid fa-shield-halved text-emerald-400 text-xs"></i>
                          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Neural Link Secure</span>
                       </div>
                    </div>

                    {/* Menu Items */}
                    <div className="p-2 space-y-1" role="none">
                       <button 
                         role="menuitem"
                         onClick={() => { setActiveView('settings'); setUserMenuOpen(false); menuButtonRef.current?.focus(); }}
                         className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-white/80 hover:text-white transition-colors"
                       >
                          <i className="fa-solid fa-sliders text-xs w-5"></i>
                          <span className="text-sm font-medium">Settings</span>
                       </button>
                       <button role="menuitem" className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-white/80 hover:text-white transition-colors">
                          <i className="fa-solid fa-brain text-xs w-5"></i>
                          <span className="text-sm font-medium">Memory Core</span>
                          <span className="ml-auto text-[9px] bg-white/10 px-1.5 py-0.5 rounded text-white/50">NEW</span>
                       </button>
                       <button role="menuitem" className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-white/80 hover:text-white transition-colors">
                          <i className="fa-solid fa-palette text-xs w-5"></i>
                          <span className="text-sm font-medium">Customize Mikasa</span>
                       </button>
                       <button role="menuitem" className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-white/80 hover:text-white transition-colors">
                          <i className="fa-solid fa-keyboard text-xs w-5"></i>
                          <span className="text-sm font-medium">Shortcuts</span>
                       </button>
                    </div>

                    <div className="h-px bg-white/5 mx-2 my-1" role="separator"></div>

                    <div className="p-2" role="none">
                       <button role="menuitem" onClick={onLogout} className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-rose-500/10 text-rose-400 hover:text-rose-300 transition-colors">
                          <i className="fa-solid fa-power-off text-xs w-5"></i>
                          <span className="text-sm font-medium">Disconnect</span>
                       </button>
                    </div>
                 </div>
               )}
            </div>
          </header>

          <div className="flex-1 overflow-hidden">
            {renderView()}
          </div>
        </main>
      </div>
  );
};

export default AppLayout;
