
import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatInterface from './components/ChatInterface';
import ImageGenerator from './components/ImageGenerator';
import VideoGenerator from './components/VideoGenerator';
import { AppView } from './types';

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<AppView>('command');
  const [isSidebarOpen, setSidebarOpen] = useState(true);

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

  const renderView = () => {
    switch (activeView) {
      case 'command':
        return <ChatInterface />;
      case 'image':
        return <ImageGenerator />;
      case 'video':
        return <VideoGenerator />;
      default:
        return <ChatInterface />;
    }
  };

  return (
    <div className="flex h-screen w-full bg-slate-950 overflow-hidden text-slate-200">
      <Sidebar 
        activeView={activeView} 
        setActiveView={setActiveView} 
        isOpen={isSidebarOpen}
        toggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
      />
      
      <main className={`flex-1 flex flex-col transition-all duration-300 ease-in-out`}>
        <header className="h-16 flex items-center justify-between px-6 glass-morphism sticky top-0 z-10 border-b border-white/5">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSidebarOpen(!isSidebarOpen)}
              className="lg:hidden p-2 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <i className="fa-solid fa-bars"></i>
            </button>
            <h1 className="text-xl font-black tracking-tighter text-white">
              {activeView === 'command' ? 'KYRA COMMAND' : `KYRA ${activeView.toUpperCase()}`}
            </h1>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-rose-500/10 text-rose-400 rounded-full text-[10px] font-black border border-rose-500/20 tracking-widest">
               <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse"></span>
               KYRA ONLINE
             </div>
             <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center">
                <i className="fa-solid fa-face-smile text-[12px] text-rose-400"></i>
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto bg-slate-900/30">
          {renderView()}
        </div>
      </main>
    </div>
  );
};

export default App;
