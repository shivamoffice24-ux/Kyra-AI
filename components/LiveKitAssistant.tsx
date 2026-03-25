
import React, { useState, useEffect, useCallback } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VoiceAssistantControlBar,
  BarVisualizer,
  useVoiceAssistant,
  useLocalParticipant,
  useConnectionState,
} from '@livekit/components-react';
import { ConnectionState } from 'livekit-client';

const LiveKitAssistant: React.FC = () => {
  const [token, setToken] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const response = await fetch('/api/token');
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.details || data.error || 'Failed to get connection token');
      }
      
      setToken(data.token);
      setUrl(data.url);
    } catch (err: any) {
      console.error('Failed to connect:', err);
      setError(err.message || 'An unexpected error occurred');
    } finally {
      setIsConnecting(false);
    }
  }, []);

  if (!token || !url) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-6 p-8">
        <div className="w-24 h-24 rounded-full bg-indigo-600/20 flex items-center justify-center animate-pulse">
          <i className="fa-solid fa-microphone text-4xl text-indigo-400"></i>
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-white">Voice Assistant Mode</h2>
          <p className="text-white/60 max-w-md">
            Connect to Mikasa's neural link for real-time, low-latency voice interaction.
          </p>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-2xl max-w-md w-full">
            <div className="flex items-start gap-3">
              <i className="fa-solid fa-circle-exclamation text-rose-400 mt-0.5"></i>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-bold text-rose-400">Connection Error</span>
                <p className="text-xs text-rose-400/80 leading-relaxed">{error}</p>
                <p className="text-[10px] text-white/40 mt-1">
                  Tip: Go to Settings → Environment Variables to configure your LiveKit credentials.
                </p>
              </div>
            </div>
          </div>
        )}

        <button
          onClick={handleConnect}
          disabled={isConnecting}
          className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full font-bold transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2"
        >
          {isConnecting ? (
            <i className="fa-solid fa-circle-notch animate-spin"></i>
          ) : (
            <i className="fa-solid fa-plug"></i>
          )}
          {isConnecting ? 'Establishing Link...' : 'Connect to Mikasa'}
        </button>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={url}
      connect={true}
      audio={true}
      video={false}
      className="flex flex-col h-full bg-[#1a1a1a]"
      onDisconnected={() => {
        setToken(null);
        setUrl(null);
      }}
    >
      <AssistantContent />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
};

const AssistantContent: React.FC = () => {
  const { state, audioTrack } = useVoiceAssistant();
  const { localParticipant } = useLocalParticipant();
  const connectionState = useConnectionState();

  return (
    <div className="flex-1 flex flex-col p-6 gap-6 overflow-hidden">
      {/* Visualizer Section */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8 glass-card rounded-3xl border border-white/5 relative overflow-hidden">
        {/* Background Glow */}
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-600/5 to-transparent pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${
            state === 'speaking' ? 'bg-indigo-600/30 scale-110 shadow-[0_0_50px_rgba(79,70,229,0.3)]' : 'bg-white/5'
          }`}>
            <i className={`fa-solid fa-brain text-5xl transition-colors duration-500 ${
              state === 'speaking' ? 'text-indigo-400' : 'text-white/20'
            }`}></i>
          </div>
          <div className="text-center">
            <p className="text-sm font-mono uppercase tracking-widest text-white/40 flex items-center gap-2 justify-center">
              <span className={`w-1.5 h-1.5 rounded-full ${connectionState === ConnectionState.Connected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`}></span>
              {state === 'speaking' ? 'Mikasa is speaking' : 
               state === 'listening' ? 'Mikasa is listening' : 
               connectionState.charAt(0).toUpperCase() + connectionState.slice(1)}
            </p>
          </div>
        </div>

        {/* Visualizer */}
        <div className="w-full max-w-md h-24 px-4">
           <BarVisualizer trackRef={audioTrack} className="w-full h-full" barCount={30} />
        </div>
      </div>

      {/* Transcript Section */}
      <div className="h-1/3 glass-card rounded-3xl border border-white/5 p-4 overflow-hidden flex flex-col">
        <div className="flex items-center gap-2 mb-3 px-2">
          <i className="fa-solid fa-quote-left text-indigo-400 text-xs"></i>
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Real-time Transcript</span>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar px-2">
           <p className="text-sm text-white/80 leading-relaxed">Mikasa's neural link is active. Transcripts will appear here as the link deepens.</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center py-4">
         <VoiceAssistantControlBar />
      </div>
    </div>
  );
};

export default LiveKitAssistant;
