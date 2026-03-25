
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useMikasaState } from '../hooks/useMikasaState';
import { VoiceModels, MikasaVoice } from '../brain/voiceModels';
import { useMikasaNeural } from './MikasaNeuralCore';
import NetworkDiagnostics from './NetworkDiagnostics';

const SETTINGS_MENU = [
  { id: 'General', icon: 'fa-gear', desc: 'Language, Voice, & Input' },
  { id: 'Network', icon: 'fa-wifi', desc: 'Speed Test & Diagnostics' },
  { id: 'Notifications', icon: 'fa-bell', desc: 'Alerts & Proactive Chat' },
  { id: 'Personalization', icon: 'fa-wand-magic-sparkles', desc: 'Themes & Avatar' },
  { id: 'Apps', icon: 'fa-grid-2', desc: 'Integrations & Plugins' },
  { id: 'Data controls', icon: 'fa-database', desc: 'Memory & Storage' },
  { id: 'Security', icon: 'fa-shield-halved', desc: 'Privacy & Permissions' },
  { id: 'Account', icon: 'fa-circle-user', desc: 'Profile & Subscription' },
];

interface SettingsProps {
  onClose: () => void;
  initialTab?: string;
  startSpeedTest?: boolean;
  onSpeedTestComplete?: () => void;
}

const Settings: React.FC<SettingsProps> = ({ onClose, initialTab, startSpeedTest, onSpeedTestComplete }) => {
  const [activeTab, setActiveTab] = useState(initialTab || 'General');
  const { voiceModel, setVoiceModel, isWakeWordEnabled, setIsWakeWordEnabled, isProactiveModeEnabled, setIsProactiveModeEnabled } = useMikasaState();
  const { speak, stop, isSpeaking } = useMikasaNeural();
  
  const [previewingVoice, setPreviewingVoice] = useState<MikasaVoice | null>(null);
  const voiceToCommit = useRef<MikasaVoice | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const settingsContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const handleVoicePreview = (selectedVoice: MikasaVoice) => {
    if (isSpeaking) stop();
    voiceToCommit.current = selectedVoice;
    speak(
      `Hello, this is the ${VoiceModels[selectedVoice].voiceName} voice.`,
      VoiceModels[selectedVoice].voiceName
    );
  };

  useEffect(() => {
    if (isSpeaking && voiceToCommit.current) setPreviewingVoice(voiceToCommit.current);
    if (!isSpeaking) {
      if (voiceToCommit.current) {
        setVoiceModel(voiceToCommit.current);
        voiceToCommit.current = null;
      }
      setPreviewingVoice(null);
    }
  }, [isSpeaking, setVoiceModel]);

  const handleTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    let newIndex = index;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      newIndex = (index + 1) % SETTINGS_MENU.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      newIndex = (index - 1 + SETTINGS_MENU.length) % SETTINGS_MENU.length;
    }

    if (newIndex !== index) {
      e.preventDefault();
      tabRefs.current[newIndex]?.focus();
      setActiveTab(SETTINGS_MENU[newIndex].id);
    }
  };
  
  // Focus trapping and Escape key handling for modal
  const handleModalKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
    
    if (e.key === 'Tab' && settingsContainerRef.current) {
      const focusableElements = settingsContainerRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      const firstElement = focusableElements[0] as HTMLElement;
      const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement.focus();
          e.preventDefault();
        }
      }
    }
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleModalKeyDown);
    const initialIndex = SETTINGS_MENU.findIndex(item => item.id === activeTab);
    tabRefs.current[initialIndex]?.focus();
    return () => {
      document.removeEventListener('keydown', handleModalKeyDown);
    };
  }, [handleModalKeyDown, activeTab]);

  const renderContent = () => {
    switch (activeTab) {
      case 'General':
        return (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="space-y-4">
              <h4 id="voice-settings-heading" className="text-sm font-black text-white/40 uppercase tracking-widest">System Voice</h4>
              <div className="grid grid-cols-2 gap-4" role="radiogroup" aria-labelledby="voice-settings-heading">
                {(Object.keys(VoiceModels) as MikasaVoice[]).map(voiceKey => (
                  <button 
                    key={voiceKey}
                    role="radio"
                    aria-checked={voiceModel === voiceKey}
                    onClick={() => handleVoicePreview(voiceKey)}
                    disabled={isSpeaking}
                    className={`p-4 rounded-xl border text-left transition-all disabled:opacity-60 disabled:cursor-not-allowed ${voiceModel === voiceKey && !previewingVoice ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10'}`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-sm">{VoiceModels[voiceKey].voiceName}</span>
                      {previewingVoice === voiceKey ? (
                        <i className="fa-solid fa-waveform animate-pulse text-emerald-400" aria-label="Previewing voice"></i>
                      ) : (
                        voiceModel === voiceKey && <i className="fa-solid fa-circle-check text-emerald-400" aria-label="Selected voice"></i>
                      )}
                    </div>
                    <span className="text-[10px] opacity-60">{VoiceModels[voiceKey].personality}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-black text-white/40 uppercase tracking-widest">Input Preferences</h4>
              <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center justify-between">
                 <div>
                    <h5 id="wake-word-label" className="font-bold text-white text-sm mb-1">Always Listening</h5>
                    <p className="text-[11px] text-white/50">Allow Mikasa to respond to the "Hey Mikasa" wake word.</p>
                 </div>
                 <button 
                    onClick={() => setIsWakeWordEnabled(!isWakeWordEnabled)}
                    role="switch" 
                    aria-checked={isWakeWordEnabled}
                    aria-labelledby="wake-word-label"
                    className={`w-12 h-6 rounded-full p-1 transition-colors ${isWakeWordEnabled ? 'bg-emerald-500/20' : 'bg-white/10'}`}
                  >
                    <div className={`w-4 h-4 rounded-full shadow-md transition-transform ${isWakeWordEnabled ? 'bg-emerald-500 translate-x-6' : 'bg-white/40 translate-x-0'}`}></div>
                 </button>
              </div>
            </div>
          </div>
        );
      case 'Network':
        // FIX: Correctly forward props from Settings to NetworkDiagnostics. `startTest` and `onTestComplete` were not defined in this scope.
        return <NetworkDiagnostics startTest={startSpeedTest} onTestComplete={onSpeedTestComplete} />;
      case 'Notifications':
        return (
          <div className="space-y-6 animate-in fade-in duration-500">
             <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center justify-between">
                 <div>
                    <h5 id="proactive-label" className="font-bold text-white text-sm mb-1">Proactive Thoughts</h5>
                    <p className="text-[11px] text-white/50">Allow Mikasa to start conversations based on your activity.</p>
                 </div>
                 <button onClick={() => setIsProactiveModeEnabled(!isProactiveModeEnabled)} role="switch" aria-checked={isProactiveModeEnabled} aria-labelledby="proactive-label" className={`w-12 h-6 rounded-full p-1 transition-colors ${isProactiveModeEnabled ? 'bg-emerald-500/20' : 'bg-white/10'}`}>
                    <div className={`w-4 h-4 rounded-full shadow-md transition-transform ${isProactiveModeEnabled ? 'bg-emerald-500 translate-x-6' : 'bg-white/40 translate-x-0'}`}></div>
                 </button>
              </div>
              <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center justify-between opacity-50 cursor-not-allowed">
                 <div>
                    <h5 className="font-bold text-white text-sm mb-1">Desktop Alerts</h5>
                    <p className="text-[11px] text-white/50">Show system notifications for tasks.</p>
                 </div>
                 <div className="w-12 h-6 bg-white/10 rounded-full p-1">
                    <div className="w-4 h-4 bg-white/40 rounded-full shadow-md"></div>
                 </div>
              </div>
          </div>
        );
      // ... other cases
      default:
        return (
          <div className="h-64 flex flex-col items-center justify-center text-white/30 border-2 border-dashed border-white/5 rounded-3xl animate-in fade-in">
             <i className="fa-solid fa-screwdriver-wrench text-4xl mb-4"></i>
             <p className="text-xs font-black uppercase tracking-widest">Module Under Construction</p>
          </div>
        );
    }
  };

  return (
    <div
      ref={settingsContainerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="h-full w-full flex flex-col lg:flex-row p-6 gap-6 max-w-7xl mx-auto overflow-hidden"
    >
      
      {/* Sidebar Navigation */}
      <div className="w-full lg:w-72 flex-shrink-0 glass-card rounded-[2rem] border border-white/5 overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
           <h2 id="settings-title" className="text-xl font-bold text-white flex items-center gap-3">
             <i className="fa-solid fa-sliders text-emerald-500"></i> Settings
           </h2>
           <button onClick={onClose} aria-label="Close settings" className="lg:hidden w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-rose-500 hover:bg-rose-500/10 transition-all">
             <i className="fa-solid fa-xmark"></i>
           </button>
        </div>
        <div role="tablist" aria-orientation="vertical" className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
          {SETTINGS_MENU.map((item, index) => (
            <button
              key={item.id}
              id={`tab-${item.id}`}
              ref={el => { tabRefs.current[index] = el; }}
              role="tab"
              aria-selected={activeTab === item.id}
              aria-controls={`tabpanel-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              tabIndex={activeTab === item.id ? 0 : -1}
              className={`w-full text-left p-3 rounded-xl flex items-center gap-4 transition-all group ${activeTab === item.id ? 'bg-white/10 text-white shadow-lg' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
            >
               <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${activeTab === item.id ? 'bg-emerald-500 text-black' : 'bg-white/5 group-hover:bg-white/10'}`}>
                  <i className={`fa-solid ${item.icon} text-sm`}></i>
               </div>
               <div>
                  <div className="text-sm font-bold leading-none mb-1">{item.id}</div>
                  <div className="text-[9px] opacity-60 font-medium">{item.desc}</div>
               </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 glass-card rounded-[2rem] border border-white/5 flex flex-col overflow-hidden">
         <div className="p-8 border-b border-white/5 flex justify-between items-center bg-white/[0.02]">
            <div>
                <h3 id={`tabpanel-title-${activeTab}`} className="text-2xl font-black text-white tracking-tight">{activeTab}</h3>
                <p className="text-xs text-white/40 font-medium mt-1">Manage your {activeTab.toLowerCase()} preferences</p>
            </div>
            <div className="flex items-center gap-4">
                <div aria-hidden="true" className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-white/10">
                    <i className={`fa-solid ${SETTINGS_MENU.find(i => i.id === activeTab)?.icon} text-white/50`}></i>
                </div>
                <div aria-hidden="true" className="h-8 w-px bg-white/10 mx-2 hidden lg:block"></div>
                <button 
                   onClick={onClose}
                   className="w-10 h-10 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/20 flex items-center justify-center transition-all hover:scale-105"
                   aria-label="Close Settings"
                >
                   <i className="fa-solid fa-xmark"></i>
                </button>
            </div>
         </div>
         <div 
           id={`tabpanel-${activeTab}`}
           role="tabpanel"
           aria-labelledby={`tab-${activeTab}`}
           tabIndex={0}
           className="flex-1 overflow-y-auto custom-scrollbar p-8 focus:outline-none"
         >
            {renderContent()}
         </div>
      </div>

    </div>
  );
};

export default Settings;