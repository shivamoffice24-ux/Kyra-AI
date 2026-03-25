
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useMikasaNeural } from './MikasaNeuralCore';
import { MikasaVision } from '../brain/VisionEngine';
import { useMikasaState } from '../hooks/useMikasaState';

const EFFECTS = [
  { id: 'none', label: 'Normal', class: '' },
  { id: 'cyber', label: 'Cyber Link', class: 'hue-rotate-90 contrast-125 saturate-150' },
  { id: 'noir', label: 'Noir Detect', class: 'grayscale contrast-125 brightness-90' },
  { id: 'thermal', label: 'Thermal', class: 'invert hue-rotate-180 saturate-200' },
];

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((r) => { const f = new FileReader(); f.onloadend = () => r((f.result as string).split(',')[1]); f.readAsDataURL(blob); });
}

const CameraStream: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { speak, isSpeaking } = useMikasaNeural();
  const { voiceModel } = useMikasaState();
  
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [isObserving, setIsObserving] = useState(true);
  const [lastReaction, setLastReaction] = useState<string | null>(null);
  const [detectedEmotion, setDetectedEmotion] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Camera Features
  const [lowLightMode, setLowLightMode] = useState(false);
  const [focusMode, setFocusMode] = useState<'auto' | 'manual'>('auto');
  const [focusDistance, setFocusDistance] = useState(50); // 0-100
  const [supportsFocus, setSupportsFocus] = useState(false);
  const [activeEffect, setActiveEffect] = useState('none');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [supportsZoom, setSupportsZoom] = useState(false);

  useEffect(() => {
    let localStream: MediaStream | null = null;
    const videoEl = videoRef.current;

    const startCamera = async () => {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 1280 }, 
            height: { ideal: 720 },
            advanced: [{ focusMode: 'continuous' }] as any 
          },
          audio: false 
        });
        setStream(localStream);
        
        const track = localStream.getVideoTracks()[0];
        const caps = track.getCapabilities() as any;
        
        if (caps.focusMode && caps.focusMode.includes('manual')) setSupportsFocus(true);
        if (caps.zoom) setSupportsZoom(true);

        if (videoEl) {
          videoEl.onloadedmetadata = () => {
            setIsVideoReady(true);
          };
          videoEl.srcObject = localStream;
        }
      } catch (err: any) {
        console.error("Camera access denied:", err);
        if (err.name === 'NotAllowedError') setError("Access denied. Please enable camera permissions.");
        else if (err.name === 'NotFoundError') setError("No camera device found.");
        else setError(err.message || "Visual sensor initialization failed.");
      }
    };

    startCamera();

    return () => {
      if (localStream) localStream.getTracks().forEach(track => track.stop());
      if (videoEl) videoEl.onloadedmetadata = null;
    };
  }, []);

  // --- VISION OBSERVATION LOOP ---
  const observe = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isSpeaking || isAnalyzing || !isVideoReady) return;
    
    setIsAnalyzing(true);

    try {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        
        if (video.readyState >= video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(video, 0, 0);

            canvas.toBlob(async (blob) => {
                try {
                    if (blob) {
                        const base64 = await blobToBase64(blob);
                        const result = await MikasaVision.analyzeUserEmotion(base64);
                        
                        if (result) {
                            setDetectedEmotion(result.emotion);
                            if (result.reaction) {
                                setLastReaction(null);
                                setTimeout(() => {
                                    setLastReaction(result.reaction);
                                    if (result.reaction) speak(result.reaction, voiceModel);
                                }, 100);
                            }
                        }
                    }
                } catch (e) {
                    console.error("Blob processing error", e);
                } finally {
                    setIsAnalyzing(false);
                }
            }, 'image/jpeg', 0.6);
        } else {
            setIsAnalyzing(false);
        }
    } catch (e) {
        console.error("Observation Loop Error:", e);
        setIsAnalyzing(false);
    }
  }, [isSpeaking, isAnalyzing, voiceModel, speak, isVideoReady]);


  useEffect(() => {
    if (!isObserving || !isVideoReady) return;

    observe(); // Initial observation
    const intervalId = setInterval(observe, 3000); // Faster observation for real-time feel
    
    return () => clearInterval(intervalId);

  }, [isObserving, isVideoReady, observe]);

  const updateTrackConstraint = async (constraint: any) => {
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    try {
        await track.applyConstraints({ advanced: [constraint] });
    } catch (e) {
        console.warn("Constraint failed:", e);
    }
  };

  const handleFocusChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    setFocusDistance(val);
    if (focusMode === 'manual') {
        updateTrackConstraint({ focusMode: 'manual', focusDistance: val / 100 });
    }
  };

  const toggleFocusMode = () => {
    const newMode = focusMode === 'auto' ? 'manual' : 'auto';
    setFocusMode(newMode);
    updateTrackConstraint({ focusMode: newMode });
  };

  const handleZoomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      setZoomLevel(val);
      updateTrackConstraint({ zoom: val });
  };

  const getEffectClass = () => {
      const effect = EFFECTS.find(e => e.id === activeEffect);
      return effect ? effect.class : '';
  };

  return (
    <div className="h-full flex items-center justify-center p-4 lg:p-8 bg-[#0A0A0B] overflow-hidden">
      {/* Hidden Canvas for Processing */}
      <canvas ref={canvasRef} className="hidden" />

      <div className="relative w-full h-full max-w-6xl flex flex-col lg:flex-row gap-6">
          
        {/* MAIN VIEWFINDER */}
        <div className="relative flex-1 aspect-video lg:aspect-auto glass-card rounded-[2rem] overflow-hidden border border-white/10 shadow-[0_0_100px_rgba(0,0,0,0.5)]">
            {error ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-rose-500 bg-black/80 backdrop-blur-sm p-6 text-center">
                <i className="fa-solid fa-eye-slash text-4xl mb-4 animate-pulse"></i>
                <h3 className="text-xl font-bold uppercase tracking-widest mb-2">Sensor Offline</h3>
                <p className="text-sm font-medium text-white/60">{error}</p>
            </div>
            ) : (
            <>
                {!isVideoReady && !error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 z-30">
                        <i className="fa-solid fa-spinner fa-spin text-3xl text-white/50 mb-4"></i>
                        <p className="text-xs font-bold text-white/60 uppercase tracking-widest">Initializing Visual Sensor...</p>
                    </div>
                )}
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover transform scale-x-[-1] transition-all duration-500 ${getEffectClass()} ${!isVideoReady ? 'opacity-0' : 'opacity-100'}`}
                    style={{ 
                        filter: lowLightMode 
                            ? 'brightness(1.5) contrast(1.2) saturate(1.1)' 
                            : undefined 
                    }}
                />
                
                {/* Visual Overlays based on Effect */}
                {activeEffect === 'cyber' && (
                    <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-10 bg-[length:100%_4px,6px_100%]"></div>
                )}
                {activeEffect === 'noir' && (
                    <div className="absolute inset-0 pointer-events-none opacity-20 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] z-10"></div>
                )}
                
                {/* HUD Overlay */}
                <div className="absolute inset-0 pointer-events-none select-none z-20">
                    <div className="absolute top-8 left-8 flex items-center gap-4">
                        <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 rounded-full border border-emerald-500/20 backdrop-blur-md">
                            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em]">Visual Cortex Active</span>
                        </div>
                        {isObserving && (
                             <div className="px-2 py-0.5 bg-blue-500/20 rounded border border-blue-500/30 text-[9px] font-black text-blue-200 uppercase tracking-wider animate-pulse">
                                Observing Emotions...
                             </div>
                        )}
                    </div>

                    <div className={`absolute top-8 right-8 flex items-center gap-2 px-3 py-1 bg-rose-500/20 rounded-full border border-rose-500/30 backdrop-blur-md transition-opacity duration-300 ${isAnalyzing ? 'opacity-100' : 'opacity-0'}`}>
                        <div className="w-2 h-2 bg-rose-500 rounded-full animate-ping"></div>
                        <span className="text-[10px] font-black text-rose-300 uppercase tracking-[0.2em]">Analyzing</span>
                    </div>

                    {/* Detected Emotion / Reaction Bubble */}
                    {lastReaction && (
                        <div className="absolute bottom-10 left-10 max-w-sm">
                            <div className="glass-card p-4 rounded-2xl rounded-bl-none border border-white/20 animate-in slide-in-from-bottom-5 fade-in duration-500">
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">Mikasa detected: {detectedEmotion}</span>
                                </div>
                                <p className="text-sm font-medium text-white leading-relaxed">"{lastReaction}"</p>
                            </div>
                        </div>
                    )}

                    {/* Focus Reticle */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 border border-white/30 rounded-full flex items-center justify-center opacity-50">
                        <div className="w-1 h-1 bg-white rounded-full"></div>
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-0.5 h-2 bg-white"></div>
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-0.5 h-2 bg-white"></div>
                        <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-0.5 bg-white"></div>
                        <div className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 w-2 h-0.5 bg-white"></div>
                    </div>
                </div>
            </>
            )}
        </div>

        {/* CONTROLS PANEL */}
        <div className="w-full lg:w-72 flex-shrink-0 glass-card rounded-[2rem] p-6 border border-white/5 flex flex-col gap-8 overflow-y-auto custom-scrollbar">
            <div>
                <h3 className="text-xs font-black text-white/40 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <i className="fa-solid fa-brain"></i> Neural Vision
                </h3>

                <button 
                    role="switch"
                    aria-checked={isObserving}
                    onClick={() => setIsObserving(!isObserving)}
                    className={`w-full py-4 rounded-xl flex items-center justify-between px-4 transition-all mb-4 ${isObserving ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-200' : 'bg-white/5 border border-white/5 text-white/60 hover:bg-white/10'}`}
                >
                    <div className="flex items-center gap-3">
                        {isAnalyzing ? (
                            <i className="fa-solid fa-brain fa-beat"></i>
                        ) : (
                            <i className={`fa-solid ${isObserving ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                        )}
                        <span className="text-xs font-bold uppercase tracking-wide">Emotion Sense</span>
                    </div>
                    <div className={`w-8 h-4 rounded-full p-0.5 transition-colors ${isObserving ? 'bg-emerald-500' : 'bg-white/10'}`}>
                        <div className={`w-3 h-3 bg-white rounded-full shadow-sm transform transition-transform ${isObserving ? 'translate-x-4' : 'translate-x-0'}`}></div>
                    </div>
                </button>
                
                <div className="mt-2 bg-white/5 rounded-xl p-3 border border-white/5 text-center" aria-live="polite">
                    <span className="text-[9px] font-black uppercase tracking-widest text-white/40">Detected Emotion</span>
                    <p className="text-lg font-bold text-emerald-400 capitalize mt-1 h-7 flex items-center justify-center">
                        {isAnalyzing ? <i className="fa-solid fa-spinner animate-spin text-sm"></i> : (detectedEmotion || '...')}
                    </p>
                </div>


                <h3 className="text-xs font-black text-white/40 uppercase tracking-widest mb-4 flex items-center gap-2 mt-8">
                    <i className="fa-solid fa-sliders"></i> Sensor Controls
                </h3>
                
                {/* Low Light Toggle */}
                <button
                    role="switch"
                    aria-checked={lowLightMode}
                    onClick={() => setLowLightMode(!lowLightMode)}
                    className={`w-full py-4 rounded-xl flex items-center justify-between px-4 transition-all mb-4 ${lowLightMode ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-200' : 'bg-white/5 border border-white/5 text-white/60 hover:bg-white/10'}`}
                >
                    <div className="flex items-center gap-3">
                        <i className="fa-solid fa-lightbulb"></i>
                        <span className="text-xs font-bold uppercase tracking-wide">Low Light Boost</span>
                    </div>
                    <div className={`w-8 h-4 rounded-full p-0.5 transition-colors ${lowLightMode ? 'bg-yellow-500' : 'bg-white/10'}`}>
                        <div className={`w-3 h-3 bg-white rounded-full shadow-sm transform transition-transform ${lowLightMode ? 'translate-x-4' : 'translate-x-0'}`}></div>
                    </div>
                </button>

                {/* Focus Control */}
                <div className="space-y-3 mb-6">
                    <div className="flex justify-between items-center">
                        <label htmlFor="focus-slider" className="text-[10px] font-bold text-white/60 uppercase">Focus</label>
                        {supportsFocus ? (
                            <button onClick={toggleFocusMode} className="text-[9px] bg-white/10 px-2 py-0.5 rounded hover:bg-white/20 transition-colors uppercase font-black">
                                {focusMode}
                            </button>
                        ) : (
                            <span className="text-[9px] text-white/20 uppercase">N/A</span>
                        )}
                    </div>
                    <input 
                        id="focus-slider"
                        type="range" 
                        min="0" max="100" 
                        value={focusDistance} 
                        onChange={handleFocusChange}
                        disabled={!supportsFocus || focusMode === 'auto'}
                        className="w-full accent-emerald-500 h-1 bg-white/10 rounded-full appearance-none disabled:opacity-30"
                        aria-label="Focus distance"
                    />
                </div>

                {/* Zoom Control */}
                 <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label htmlFor="zoom-slider" className="text-[10px] font-bold text-white/60 uppercase">Zoom</label>
                        <span className="text-[9px] text-white/40 font-mono">{zoomLevel.toFixed(1)}x</span>
                    </div>
                    <input 
                        id="zoom-slider"
                        type="range" 
                        min="1" max="5" step="0.1"
                        value={zoomLevel} 
                        onChange={handleZoomChange}
                        disabled={!supportsZoom}
                        className="w-full accent-emerald-500 h-1 bg-white/10 rounded-full appearance-none disabled:opacity-30"
                        aria-label="Zoom level"
                    />
                </div>
            </div>

            <div className="h-px bg-white/10"></div>

            <div>
                <h3 id="optic-filters-label" className="text-xs font-black text-white/40 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <i className="fa-solid fa-wand-magic-sparkles"></i> Optic Filters
                </h3>
                <div className="grid grid-cols-2 gap-3" role="group" aria-labelledby="optic-filters-label">
                    {EFFECTS.map(effect => (
                        <button
                            key={effect.id}
                            onClick={() => setActiveEffect(effect.id)}
                            aria-pressed={activeEffect === effect.id}
                            className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all ${
                                activeEffect === effect.id 
                                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' 
                                : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
                            }`}
                        >
                            <div className={`w-6 h-6 rounded-full bg-current opacity-20 ${activeEffect === effect.id ? 'animate-pulse' : ''}`}></div>
                            <span className="text-[9px] font-bold uppercase tracking-wide">{effect.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>

      </div>
    </div>
  );
};

export default CameraStream;
