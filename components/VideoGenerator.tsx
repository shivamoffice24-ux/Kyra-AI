
import React, { useState, useEffect } from 'react';
import { useMikasaState } from '../hooks/useMikasaState';

const VideoGenerator: React.FC = () => {
  const { trackTask } = useMikasaState();
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    trackTask('Video Synthesis', isGenerating);
  }, [isGenerating]);

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    setStatusMessage("Video synthesis is currently offline. Please connect via LiveKit Neural Link for real-time interaction.");
  };

  return (
    <div className="h-full flex flex-col p-6 max-w-6xl mx-auto w-full">
      <div className="glass-morphism p-8 rounded-3xl border border-rose-500/20 mb-8 shadow-xl">
        <h2 className="text-2xl font-black mb-6 flex items-center gap-3 tracking-tight text-white">
          <i className="fa-solid fa-film text-rose-400"></i>
          Reality Studio
        </h2>
        
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1">
            <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-2 px-1">Scene Description</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., A majestic dragon flying over a futuristic neon city..."
              className="w-full bg-slate-900/50 border border-slate-800 rounded-2xl p-4 min-h-[120px] focus:ring-2 focus:ring-rose-500/30 outline-none transition-all resize-none text-slate-100 font-medium"
            />
          </div>
          <div className="md:w-56 space-y-4">
            <div>
              <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-2 px-1">Aspect Ratio</label>
              <div className="grid grid-cols-2 gap-2">
                {['16:9', '9:16'].map(ratio => (
                  <button key={ratio} onClick={() => setAspectRatio(ratio)} className={`py-2 rounded-xl border text-xs font-bold transition-all ${aspectRatio === ratio ? 'bg-rose-500/20 border-rose-500 text-rose-200' : 'bg-slate-800/50 border-slate-800 text-slate-500'}`}>{ratio}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-2 px-1">Resolution</label>
              <div className="grid grid-cols-2 gap-2">
                {(['720p', '1080p'] as const).map(res => (
                  <button key={res} onClick={() => setResolution(res)} className={`py-2 rounded-xl border text-xs font-bold transition-all ${resolution === res ? 'bg-rose-500/20 border-rose-500 text-rose-200' : 'bg-slate-800/50 border-slate-800 text-slate-500'}`}>{res}</button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <button 
          onClick={handleGenerate}
          disabled={!prompt.trim() || isGenerating}
          className="mt-8 w-full md:w-auto px-12 py-4 bg-gradient-to-r from-rose-600 to-pink-600 disabled:opacity-50 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-lg"
        >
          {isGenerating ? (<><i className="fa-solid fa-spinner animate-spin"></i> Synthesizing...</>) : (<><i className="fa-solid fa-wand-magic-sparkles"></i> Generate Video</>)}
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center overflow-auto custom-scrollbar pr-2 border-2 border-dashed border-slate-800 rounded-3xl bg-black/20">
        {isGenerating ? (
          <div className="text-center text-slate-500">
            <i className="fa-solid fa-spinner-third text-4xl animate-spin mb-4"></i>
            <p className="font-bold">{statusMessage}</p>
          </div>
        ) : generatedVideoUrl ? (
          <video src={generatedVideoUrl} controls autoPlay loop className="max-w-full max-h-full rounded-2xl" />
        ) : (
          <div className="text-center text-slate-700">
            <i className="fa-solid fa-clapperboard-play text-4xl mb-3 opacity-20"></i>
            <p className="font-bold text-sm">Your generated video will appear here</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoGenerator;
