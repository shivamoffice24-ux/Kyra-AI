
import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';

interface AIStudio {
  hasSelectedApiKey(): Promise<boolean>;
  openSelectKey(): Promise<void>;
}

const VIDEO_STYLES = [
  { id: 'cinematic', label: 'Cinematic', icon: 'fa-clapperboard', prompt: 'Cinematic film style, high production value, professional color grading, 8k resolution.' },
  { id: 'animated', label: 'Animated', icon: 'fa-wand-magic-sparkles', prompt: 'Animated style, high-quality 3D animation, vibrant colors, expressive characters.' },
  { id: 'documentary', label: 'Documentary', icon: 'fa-camera-movie', prompt: 'Documentary realism, handheld camera feel, natural lighting, high detail, raw footage style.' },
  { id: 'cyberpunk', label: 'Cyberpunk', icon: 'fa-microchip', prompt: 'Cyberpunk aesthetic, neon lighting, rainy atmosphere, futuristic urban setting.' },
  { id: 'retro', label: 'Retro VHS', icon: 'fa-tape', prompt: '90s VHS tape style, tracking lines, analog glitch, lo-fi aesthetic, nostalgic colors.' },
  { id: 'scifi', label: 'Sci-Fi', icon: 'fa-rocket', prompt: 'Futuristic sci-fi aesthetic, high-tech elements, interstellar atmosphere, detailed machinery.' },
  { id: 'noir', label: 'Film Noir', icon: 'fa-user-secret', prompt: 'Classic film noir, black and white, dramatic shadows, high contrast, detective aesthetic.' },
];

const VIDEO_MOODS = [
  { id: 'dreamy', label: 'Dreamy', prompt: 'soft focus, ethereal atmosphere, dreamy vibes' },
  { id: 'energetic', label: 'Energetic', prompt: 'fast-paced, high energy, dynamic movement' },
  { id: 'dark', label: 'Dark', prompt: 'moody, dramatic shadows, mysterious, noir' },
  { id: 'peaceful', label: 'Peaceful', prompt: 'calm, serene, tranquil, slow motion' },
  { id: 'angry', label: 'Angry', prompt: 'intense contrast, aggressive camera, fiery palette' },
  { id: 'sad', label: 'Sad', prompt: 'somber muted tones, desaturated, melancholy' },
  { id: 'nostalgic', label: 'Nostalgic', prompt: 'warm vintage tones, grainy film, childhood memory feel' },
  { id: 'tense', label: 'Tense', prompt: 'suspenseful, heartbeat rhythm, jittery camera, anxious atmosphere' },
  { id: 'romantic', label: 'Romantic', prompt: 'golden hour lighting, soft glow, intimate, loving atmosphere' },
];

const VideoGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('cinematic');
  const [selectedMood, setSelectedMood] = useState('dreamy');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const getAIStudio = (): AIStudio => (window as any).aistudio;

  useEffect(() => {
    checkApiKey();
  }, []);

  const checkApiKey = async () => {
    try {
      const selected = await getAIStudio().hasSelectedApiKey();
      setHasKey(selected);
    } catch (e) { console.error(e); }
  };

  const handleSelectKey = async () => {
    await getAIStudio().openSelectKey();
    setHasKey(true);
  };

  const generateVideo = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setStatusMessage('Kyra is setting up the scene...');
    setVideoUrl(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const styleObj = VIDEO_STYLES.find(s => s.id === selectedStyle);
      const moodObj = VIDEO_MOODS.find(m => m.id === selectedMood);
      
      const enhancedPrompt = `${styleObj?.prompt} Subject: ${prompt}. Mood and Tone: ${moodObj?.prompt}.`;

      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: enhancedPrompt,
        config: {
          numberOfVideos: 1,
          resolution: resolution,
          aspectRatio: aspectRatio
        }
      });

      setStatusMessage('Directing AI pixels (this might take a few minutes)...');
      
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({operation: operation});
      }

      if (operation.response?.generatedVideos?.[0]?.video?.uri) {
        const downloadLink = operation.response.generatedVideos[0].video.uri;
        const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
        const blob = await response.blob();
        setVideoUrl(URL.createObjectURL(blob));
        setStatusMessage('Your video is ready!');
      }
    } catch (error: any) {
      console.error('Video Generation Error:', error);
      if (error.message?.includes("Requested entity was not found")) {
        setHasKey(false);
        setStatusMessage('API Session expired. Please re-select key.');
      } else {
        setStatusMessage('Generation failed. Please try again.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  if (!hasKey) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-center">
        <div className="max-w-md glass-morphism p-10 rounded-[2.5rem] border border-rose-500/20 shadow-2xl">
          <div className="w-20 h-20 bg-rose-500/20 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-8 rotate-12">
            <i className="fa-solid fa-film text-3xl"></i>
          </div>
          <h2 className="text-2xl font-black mb-4 tracking-tight text-white">Studio Access</h2>
          <p className="text-slate-400 mb-8 leading-relaxed text-sm">
            High-quality video synthesis requires an API key from a paid project. It's a Kyra premium feature!
          </p>
          <div className="space-y-4">
            <button 
              onClick={handleSelectKey}
              className="w-full bg-rose-600 hover:bg-rose-500 text-white font-black py-4 px-6 rounded-2xl transition-all shadow-lg shadow-rose-900/30 uppercase tracking-widest text-xs"
            >
              Select Paid API Key
            </button>
            <a 
              href="https://ai.google.dev/gemini-api/docs/billing" 
              target="_blank" 
              className="block text-[10px] text-slate-500 hover:text-rose-400 font-bold tracking-widest uppercase transition-colors"
            >
              Billing Documentation
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full max-w-6xl mx-auto p-6 w-full flex flex-col gap-8 overflow-y-auto custom-scrollbar">
      <div className="glass-morphism p-8 rounded-[2rem] border border-rose-500/10 shadow-xl">
        <h2 className="text-2xl font-black mb-2 flex items-center gap-3 tracking-tighter text-white">
          <i className="fa-solid fa-clapperboard text-rose-400"></i>
          Video Studio
        </h2>
        <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-8 px-1">Artistic Cinematic Synthesis</p>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-3 px-1">1. Visual Style</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {VIDEO_STYLES.map(style => (
                  <button
                    key={style.id}
                    onClick={() => setSelectedStyle(style.id)}
                    className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
                      selectedStyle === style.id 
                      ? 'bg-rose-500/20 border-rose-500 text-rose-200 shadow-lg shadow-rose-900/20' 
                      : 'bg-slate-900/50 border-slate-800 text-slate-500 hover:border-slate-700'
                    }`}
                  >
                    <i className={`fa-solid ${style.icon} text-sm`}></i>
                    <span className="font-bold text-[10px] uppercase tracking-tight">{style.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-3 px-1">2. Emotional Tone</label>
              <div className="flex flex-wrap gap-2">
                {VIDEO_MOODS.map(mood => (
                  <button
                    key={mood.id}
                    onClick={() => setSelectedMood(mood.id)}
                    className={`px-3 py-1.5 rounded-full border text-[9px] font-black uppercase tracking-widest transition-all ${
                      selectedMood === mood.id 
                      ? 'bg-rose-600 border-rose-500 text-white shadow-lg shadow-rose-900/40' 
                      : 'bg-slate-800/50 border-slate-800 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {mood.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-3 px-1">3. Resolution</label>
                <div className="flex gap-2">
                  {['720p', '1080p'].map(res => (
                    <button
                      key={res}
                      onClick={() => setResolution(res as any)}
                      className={`flex-1 py-2 rounded-xl border text-[10px] font-black transition-all ${
                        resolution === res 
                        ? 'bg-slate-700 border-slate-500 text-white' 
                        : 'bg-slate-900/50 border-slate-800 text-slate-600'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-3 px-1">4. Aspect Ratio</label>
                <div className="flex gap-2">
                  {[
                    { id: '16:9', icon: 'fa-rectangle-wide' },
                    { id: '9:16', icon: 'fa-mobile-screen' }
                  ].map(ratio => (
                    <button
                      key={ratio.id}
                      onClick={() => setAspectRatio(ratio.id as any)}
                      className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-2 text-[10px] font-black transition-all ${
                        aspectRatio === ratio.id 
                        ? 'bg-slate-700 border-slate-500 text-white' 
                        : 'bg-slate-900/50 border-slate-800 text-slate-600'
                      }`}
                    >
                      <i className={`fa-solid ${ratio.icon}`}></i>
                      {ratio.id}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1 px-1">5. Scene Description</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the action (e.g. A futuristic robot playing a violin in a rain-soaked alley)..."
              className="w-full bg-slate-900/50 border border-slate-800 rounded-2xl p-6 min-h-[160px] focus:ring-2 focus:ring-rose-500/30 outline-none transition-all text-slate-100 font-medium text-lg placeholder-slate-600 resize-none"
            />
            <button 
              onClick={generateVideo}
              disabled={!prompt.trim() || isGenerating}
              className="w-full py-5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-lg shadow-rose-900/40"
            >
              {isGenerating ? <><i className="fa-solid fa-clapperboard animate-pulse"></i> Kyra is Directing...</> : <><i className="fa-solid fa-play"></i> Generate Movie</>}
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center min-h-[400px] glass-morphism rounded-[2.5rem] border border-slate-800/50 overflow-hidden relative shadow-inner mb-6">
        {videoUrl ? (
          <div className={`w-full h-full flex items-center justify-center bg-black ${aspectRatio === '9:16' ? 'p-10' : ''}`}>
            <video 
              src={videoUrl} 
              controls 
              className={`${aspectRatio === '9:16' ? 'h-full w-auto rounded-3xl' : 'w-full h-auto'} shadow-2xl`}
              autoPlay
              loop
            />
          </div>
        ) : isGenerating ? (
          <div className="flex flex-col items-center gap-8 px-10 text-center">
            <div className="relative">
              <div className="w-28 h-28 border-[6px] border-slate-900 border-t-rose-500 rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <i className="fa-solid fa-camera-movie text-3xl text-rose-400 animate-pulse"></i>
              </div>
            </div>
            <div className="space-y-3">
              <h3 className="text-xl font-black tracking-tight text-white">{statusMessage}</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                Resolution: {resolution} • Style: {selectedStyle}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-slate-700">
             <div className="w-24 h-24 border-2 border-dashed border-slate-800 rounded-[2rem] flex items-center justify-center mb-6">
                <i className="fa-solid fa-video text-4xl opacity-10"></i>
             </div>
             <p className="font-black text-xs uppercase tracking-widest opacity-40">Awaiting Director's Command</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoGenerator;
