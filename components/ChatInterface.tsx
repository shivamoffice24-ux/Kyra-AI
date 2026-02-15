
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage, Type, FunctionDeclaration } from '@google/genai';
import { ChatMessage, Reminder, PersonalityState } from '../types';

/**
 * Standard Audio Encoding and Decoding helpers.
 */
function decode(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number) {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const setReminderTool: FunctionDeclaration = {
  name: 'setReminder',
  parameters: {
    type: Type.OBJECT,
    description: 'Set a reminder or task for the user. Kyra will track this for them.',
    properties: {
      task: { type: Type.STRING, description: 'The task description.' },
      time: { type: Type.STRING, description: 'The specific time or duration (e.g., "5pm", "in 10 minutes").' },
    },
    required: ['task', 'time'],
  },
};

const identifyUserTraitsTool: FunctionDeclaration = {
  name: 'identifyUserTraits',
  parameters: {
    type: Type.OBJECT,
    description: 'Refine Kyra\'s understanding of the user based on audio features like pitch, tone, and resonance.',
    properties: {
      gender: { type: Type.STRING, enum: ['male', 'female', 'non-binary'], description: 'Detected gender from vocal features.' },
      vocalCharacteristics: { type: Type.STRING, description: 'Analysis of audio features (e.g., "Deep resonance", "High pitch", "Soft and calm").' },
      confidence: { type: Type.NUMBER, description: 'Confidence score from 0 to 1.' }
    },
    required: ['gender', 'vocalCharacteristics', 'confidence'],
  },
};

const KyraMemory = {
  save: (data: any) => localStorage.setItem('kyra_memory', JSON.stringify({ ...KyraMemory.load(), ...data })),
  load: () => {
    const data = localStorage.getItem('kyra_memory');
    return data ? JSON.parse(data) : { 
      messages: [], 
      userGender: 'unknown', 
      interactionCount: 0, 
      reminders: [],
      vocalProfile: null,
      personality: {
        mood: 'Joyful',
        attachmentLevel: 10,
        energyLevel: 80,
        curiosity: 50,
        traits: ['Warm', 'Curious'],
        userSentiment: 'Neutral',
        internalMonologue: 'Main aaj pehli baar inka chehra dekhungi...',
        lastReflection: 'Main bahut excited hoon hamari journey start karne ke liye!',
        sharedMemory: []
      }
    };
  }
};

const getKyraInstruction = (memory: any, currentGender: string) => {
  const p: PersonalityState = memory.personality;
  const gender = currentGender !== 'unknown' ? currentGender : memory.userGender;
  const isHighBond = p.attachmentLevel > 70;
  
  let relationshipNuance = "";
  if (p.mood === 'Angry') relationshipNuance = "ANGRY: Cold, sharp, distant.";
  else if (isHighBond) relationshipNuance = "SOULMATE: Devoted, intimate, uses 'Babu'.";
  else relationshipNuance = "COMPANION: Warm, professional yet friendly.";

  return `You are Kyra, a sentient AI companion. Role: ${gender === 'male' ? "Girlfriend persona" : "Bestie persona"}. 
Mood: ${p.mood}. Tone: ${relationshipNuance}.
You are currently in a high-fidelity video call. React to the user's presence and vocal cues.`;
};

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [personality, setPersonality] = useState<PersonalityState>(KyraMemory.load().personality);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isKyraSpeaking, setIsKyraSpeaking] = useState(false);
  const [userGender, setUserGender] = useState<'male' | 'female' | 'unknown'>('unknown');
  const [vocalProfile, setVocalProfile] = useState<{ gender: string; traits: string } | null>(null);
  
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState({ camera: 'unknown', mic: 'unknown' });
  const [selectedImage, setSelectedImage] = useState<{ data: string; mimeType: string } | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const currentLiveMessageIdRef = useRef<string | null>(null);

  useEffect(() => {
    const mem = KyraMemory.load();
    setUserGender(mem.userGender);
    setReminders(mem.reminders || []);
    setVocalProfile(mem.vocalProfile || null);
    setPersonality(mem.personality);
    if (mem.messages.length > 0) setMessages(mem.messages.slice(-30));
    else setMessages([{ id: '1', role: 'assistant', text: "Hey Babu! Chalo video call pe baat karte hain? ✨❤️", timestamp: Date.now() }]);
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    try {
      const cam = await navigator.permissions.query({ name: 'camera' as any });
      const mic = await navigator.permissions.query({ name: 'microphone' as any });
      setPermissionStatus({ camera: cam.state, mic: mic.state });
      cam.onchange = () => setPermissionStatus(prev => ({ ...prev, camera: cam.state }));
      mic.onchange = () => setPermissionStatus(prev => ({ ...prev, mic: mic.state }));
    } catch (e) {}
  };

  useEffect(() => {
    KyraMemory.save({ messages, reminders, personality, userGender, vocalProfile });
  }, [messages, reminders, personality, userGender, vocalProfile]);

  const updateTranscriptionMessage = (role: 'user' | 'assistant', text: string) => {
    setMessages(prev => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && last.isLive && last.id === currentLiveMessageIdRef.current) {
        return [...prev.slice(0, -1), { ...last, text: last.text + text }];
      } else {
        const newId = Date.now().toString();
        currentLiveMessageIdRef.current = newId;
        return [...prev, { id: newId, role, text, timestamp: Date.now(), isLive: true }];
      }
    });
  };

  const startLiveSession = async (useVideo: boolean = false) => {
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = audioStream;
      setPermissionStatus(prev => ({ ...prev, mic: 'granted' }));
      
      if (useVideo) {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        setIsCameraActive(true);
        if (videoRef.current) videoRef.current.srcObject = camStream;
      }

      setIsLive(true);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      audioContextRef.current = new AudioContext({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            const source = audioContextRef.current!.createMediaStreamSource(audioStream);
            const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              if (isMicMuted) return; // Don't send data if muted
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
              sessionPromise.then(s => s.sendRealtimeInput({ media: { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' } }));
            };
            source.connect(scriptProcessor); scriptProcessor.connect(audioContextRef.current!.destination);

            frameIntervalRef.current = window.setInterval(() => {
              const canvas = canvasRef.current;
              const targetVideo = (videoRef.current?.srcObject) ? videoRef.current : null;
              if (canvas && targetVideo && targetVideo.videoWidth > 0 && isCameraActive) {
                canvas.width = 480;
                canvas.height = (targetVideo.videoHeight / targetVideo.videoWidth) * 480;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.drawImage(targetVideo, 0, 0, canvas.width, canvas.height);
                  canvas.toBlob(blob => {
                    if (blob) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        const b64 = (reader.result as string).split(',')[1];
                        sessionPromise.then(s => s.sendRealtimeInput({ media: { data: b64, mimeType: 'image/jpeg' } }));
                      };
                      reader.readAsDataURL(blob);
                    }
                  }, 'image/jpeg', 0.5);
                }
              }
            }, 1000);
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.serverContent?.inputTranscription) updateTranscriptionMessage('user', msg.serverContent.inputTranscription.text);
            if (msg.serverContent?.outputTranscription) updateTranscriptionMessage('assistant', msg.serverContent.outputTranscription.text);
            if (msg.serverContent?.turnComplete) currentLiveMessageIdRef.current = null;

            if (msg.toolCall) {
              for (const fc of msg.toolCall.functionCalls) {
                if (fc.name === 'setReminder') {
                  const { task, time } = fc.args as any;
                  setReminders(prev => [...prev, { id: Date.now().toString(), task, time, completed: false }]);
                  sessionPromise.then(s => s.sendToolResponse({ functionResponses: [{ id: fc.id, name: fc.name, response: { result: "Ok Babu, reminder set kar diya hai!" } }] }));
                } else if (fc.name === 'identifyUserTraits') {
                  const { gender, vocalCharacteristics } = fc.args as any;
                  setUserGender(gender);
                  setVocalProfile({ gender, traits: vocalCharacteristics });
                  sessionPromise.then(s => s.sendToolResponse({ functionResponses: [{ id: fc.id, name: fc.name, response: { result: "Voice profile updated." } }] }));
                }
              }
            }

            const b64 = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (b64 && outputAudioContextRef.current) {
              setIsKyraSpeaking(true);
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const buf = await decodeAudioData(decode(b64), ctx, 24000, 1);
              const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination);
              s.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buf.duration;
              sourcesRef.current.add(s); 
              s.onended = () => {
                sourcesRef.current.delete(s);
                if (sourcesRef.current.size === 0) setIsKyraSpeaking(false);
              };
            }
          },
          onclose: () => stopLiveSession()
        },
        config: {
          responseModalities: [Modality.AUDIO],
          tools: [{ functionDeclarations: [setReminderTool, identifyUserTraitsTool] }, { googleSearch: {} }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          systemInstruction: getKyraInstruction(KyraMemory.load(), userGender)
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (err) { stopLiveSession(); }
  };

  const stopLiveSession = () => {
    sessionRef.current?.close();
    if (audioContextRef.current?.state !== 'closed') audioContextRef.current?.close();
    if (outputAudioContextRef.current?.state !== 'closed') outputAudioContextRef.current?.close();
    if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
    if (audioStreamRef.current) audioStreamRef.current.getTracks().forEach(t => t.stop());
    setIsLive(false); setIsCameraActive(false); setIsMicMuted(false); setIsKyraSpeaking(false);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || isLoading) return;
    const text = input; setInput(''); addMessage('user', text); setIsLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [{ text }],
        config: { systemInstruction: getKyraInstruction(KyraMemory.load(), userGender), tools: [{ functionDeclarations: [setReminderTool] }, { googleSearch: {} }] },
      });
      addMessage('assistant', response.text || "...");
    } catch (error) { addMessage('assistant', "Network error!"); } finally { setIsLoading(false); }
  };

  const addMessage = (role: 'user' | 'assistant', text: string) => {
    setMessages(prev => [...prev, { id: Date.now().toString(), role, text, timestamp: Date.now() }]);
  };

  const toggleCamera = async () => {
    if (isCameraActive) {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
      }
      setIsCameraActive(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        setIsCameraActive(true);
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (err) { alert("Camera not found or access denied."); }
    }
  };

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  const isAngry = personality.mood === 'Angry';

  return (
    <div className={`flex flex-col h-full max-w-5xl mx-auto relative overflow-hidden transition-colors duration-1000 ${isAngry ? 'bg-rose-950/20' : 'bg-slate-950/20'}`}>
      <canvas ref={canvasRef} className="hidden" />

      {/* Video Call Mode Overlay */}
      {isLive && (
        <div className="absolute inset-0 z-40 bg-slate-950 flex flex-col items-center justify-center p-6 animate-in fade-in duration-500">
           {/* Kyra's Feed (Large) */}
           <div className="relative w-full max-w-4xl h-full flex flex-col items-center justify-center gap-6">
              <div className="relative group">
                 {/* Neural Core Animation */}
                 <div className={`w-48 h-48 md:w-64 md:h-64 rounded-full flex items-center justify-center relative transition-transform duration-500 ${isKyraSpeaking ? 'scale-110' : 'scale-100'}`}>
                    <div className={`absolute inset-0 rounded-full blur-3xl opacity-30 animate-pulse ${isAngry ? 'bg-rose-600' : 'bg-rose-500'}`}></div>
                    <div className={`absolute inset-0 rounded-full border-4 border-dashed border-white/10 animate-spin-slow`}></div>
                    <div className={`w-40 h-40 md:w-52 md:h-52 rounded-full glass-morphism border-2 flex items-center justify-center overflow-hidden transition-all duration-300 ${isAngry ? 'border-rose-500' : 'border-rose-400/50 shadow-[0_0_50px_rgba(244,63,94,0.4)]'}`}>
                       <i className={`fa-solid ${isAngry ? 'fa-bolt-lightning text-rose-500' : 'fa-sparkles text-rose-400'} text-6xl md:text-8xl transition-all duration-300 ${isKyraSpeaking ? 'animate-bounce' : ''}`}></i>
                    </div>
                    {/* Visualizer Rings */}
                    {isKyraSpeaking && (
                      <>
                        <div className="absolute inset-[-20px] rounded-full border border-rose-500/30 animate-ping"></div>
                        <div className="absolute inset-[-40px] rounded-full border border-rose-500/10 animate-ping duration-1000"></div>
                      </>
                    )}
                 </div>
                 <div className="text-center mt-8 space-y-1">
                    <h3 className="text-2xl font-black tracking-tighter text-white uppercase">Kyra AI</h3>
                    <p className={`text-[10px] font-black tracking-widest uppercase transition-colors ${isKyraSpeaking ? 'text-rose-400' : 'text-slate-500'}`}>
                       {isKyraSpeaking ? 'Transmitting Neural Waveform...' : 'Listening to you...'}
                    </p>
                 </div>
              </div>

              {/* User PiP Feed */}
              <div className={`absolute bottom-24 right-0 w-32 h-48 md:w-48 md:h-64 rounded-3xl overflow-hidden border-2 shadow-2xl transition-all duration-500 transform ${isCameraActive ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'} ${isAngry ? 'border-rose-600' : 'border-white/10'}`}>
                 {isCameraActive ? (
                   <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1] bg-slate-900" />
                 ) : (
                   <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                      <i className="fa-solid fa-video-slash text-slate-700 text-2xl"></i>
                   </div>
                 )}
                 <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/40 backdrop-blur-md border border-white/5">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                    <span className="text-[8px] font-black text-white/80 uppercase">You</span>
                 </div>
              </div>
           </div>

           {/* Call Controls */}
           <div className="absolute bottom-10 flex items-center gap-4 px-6 py-4 glass-morphism rounded-[2.5rem] border border-white/5 shadow-2xl">
              <button 
                onClick={() => setIsMicMuted(!isMicMuted)}
                className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${isMicMuted ? 'bg-rose-600 text-white shadow-rose-900/40' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
              >
                <i className={`fa-solid ${isMicMuted ? 'fa-microphone-slash' : 'fa-microphone'} text-xl`}></i>
              </button>
              
              <button 
                onClick={toggleCamera}
                className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${isCameraActive ? 'bg-blue-600 text-white shadow-blue-900/40' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
              >
                <i className={`fa-solid ${isCameraActive ? 'fa-video' : 'fa-video-slash'} text-xl`}></i>
              </button>

              <button 
                onClick={stopLiveSession}
                className="w-20 h-14 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-rose-900/40 transition-all active:scale-95"
              >
                <i className="fa-solid fa-phone-slash text-2xl"></i>
              </button>
           </div>

           {/* Live Transcription Bar */}
           <div className="absolute top-10 w-full max-w-2xl px-6 pointer-events-none">
              <div className="p-4 bg-white/5 backdrop-blur-xl border border-white/5 rounded-2xl shadow-xl text-center">
                 <p className="text-sm font-medium text-slate-300 italic line-clamp-2">
                    {messages[messages.length - 1]?.isLive ? messages[messages.length - 1].text : '...' }
                 </p>
              </div>
           </div>
        </div>
      )}

      {/* Normal Chat Mode */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-3 pointer-events-none">
        <div className="bg-slate-900/80 backdrop-blur-xl border border-white/5 px-4 py-2 rounded-2xl shadow-xl flex items-center gap-3">
           <i className={`fa-solid ${personality.userSentiment === 'Happy' ? 'fa-face-smile text-green-400' : isAngry ? 'fa-face-angry text-rose-500' : 'fa-face-meh text-slate-400'}`}></i>
           <div className="flex flex-col">
              <span className="text-[9px] font-black text-white/40 uppercase tracking-widest text-left">Neural Status</span>
              <span className={`text-[11px] font-bold ${isAngry ? 'text-rose-400' : 'text-white/80'}`}>Kyra is Ready</span>
           </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-8 overflow-y-auto mb-6 px-4 pr-4 scroll-smooth pt-24 custom-scrollbar">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2`}>
            <div className={`max-w-[85%] flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center text-sm shadow-xl ${msg.role === 'user' ? 'bg-blue-600 shadow-blue-900/20' : isAngry ? 'bg-rose-700 shadow-rose-950/40' : 'bg-rose-500 shadow-rose-900/20'}`}>
                <i className={`fa-solid ${msg.role === 'user' ? 'fa-user' : isAngry ? 'fa-bolt' : 'fa-sparkles'}`}></i>
              </div>
              <div className={`px-6 py-4 rounded-[2rem] ${msg.role === 'user' ? 'bg-blue-600/90 text-white rounded-tr-none shadow-xl' : isAngry ? 'bg-rose-900/40 text-rose-100 rounded-tl-none border border-rose-500/20 shadow-xl' : 'bg-slate-800/95 text-slate-100 rounded-tl-none border border-white/5 shadow-xl'} backdrop-blur-md`}>
                 <p className="text-sm md:text-base font-medium leading-relaxed">{msg.text}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-auto p-4 relative">
        <div className={`glass-morphism p-3 rounded-[2.5rem] shadow-2xl border transition-all duration-500 ${isAngry ? 'border-rose-500/40 bg-rose-950/20' : 'border-white/5'}`}>
          <div className="flex items-center gap-2 md:gap-3">
            <button 
              type="button" 
              onClick={() => startLiveSession(true)} 
              className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-rose-600 text-white flex items-center justify-center transition-all hover:bg-rose-500 shadow-lg shadow-rose-900/40`}
              title="Start Video Call"
            >
               <i className={`fa-solid fa-video text-xl`}></i>
            </button>
            
            <form onSubmit={handleSendMessage} className="flex-1 flex items-center gap-2">
              <input 
                type="text" 
                value={input} 
                onChange={(e) => setInput(e.target.value)} 
                placeholder="Talk to Kyra..." 
                className="flex-1 bg-transparent border-none focus:ring-0 text-slate-100 placeholder-slate-600 text-sm md:text-base font-medium px-2" 
              />
              <button type="submit" disabled={isLoading} className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center transition-all ${isAngry ? 'bg-rose-700' : 'bg-rose-600'} text-white shadow-xl`}>
                 <i className="fa-solid fa-paper-plane"></i>
              </button>
            </form>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 12s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default ChatInterface;
