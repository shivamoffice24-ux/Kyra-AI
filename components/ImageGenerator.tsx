
import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { GeneratedImage } from '../types';

const ImageGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: prompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio as any
          }
        }
      });

      let foundImage = false;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          setImages(prev => [{
            id: Date.now().toString(),
            url: imageUrl,
            prompt: prompt,
            timestamp: Date.now()
          }, ...prev]);
          foundImage = true;
          break;
        }
      }
      setPrompt('');
    } catch (error) {
      console.error('Image Generation Error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="h-full flex flex-col p-6 max-w-6xl mx-auto w-full">
      <div className="glass-morphism p-8 rounded-3xl border border-rose-500/20 mb-8 shadow-xl">
        <h2 className="text-2xl font-black mb-6 flex items-center gap-3 tracking-tight">
          <i className="fa-solid fa-palette text-rose-400"></i>
          Image Forge
        </h2>
        
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1">
            <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-2 px-1">Describe the Vision</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. A whimsical garden with floating lanterns, soft pink morning light..."
              className="w-full bg-slate-900/50 border border-slate-800 rounded-2xl p-4 min-h-[120px] focus:ring-2 focus:ring-rose-500/30 outline-none transition-all resize-none text-slate-100 font-medium"
            />
          </div>
          <div className="md:w-56">
            <label className="block text-[10px] font-black text-rose-400 uppercase tracking-widest mb-2 px-1">Aspect Ratio</label>
            <div className="grid grid-cols-2 gap-2">
              {['1:1', '16:9', '9:16', '4:3', '3:4'].map(ratio => (
                <button
                  key={ratio}
                  onClick={() => setAspectRatio(ratio)}
                  className={`py-2 rounded-xl border text-xs font-bold transition-all ${
                    aspectRatio === ratio 
                    ? 'bg-rose-500/20 border-rose-500 text-rose-200 shadow-[0_0_15px_rgba(244,63,94,0.2)]' 
                    : 'bg-slate-800/50 border-slate-800 text-slate-500 hover:border-slate-600'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button 
          onClick={handleGenerate}
          disabled={!prompt.trim() || isGenerating}
          className="mt-8 w-full md:w-auto px-12 py-4 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-lg shadow-rose-900/30 active:scale-95"
        >
          {isGenerating ? (
            <><i className="fa-solid fa-spinner animate-spin"></i> Forging...</>
          ) : (
            <><i className="fa-solid fa-wand-magic-sparkles"></i> Create Visual</>
          )}
        </button>
      </div>

      <div className="flex-1">
        <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2 px-2">
          <i className="fa-solid fa-images"></i> Recent Creations
        </h3>
        
        {images.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-3xl text-slate-700">
            <i className="fa-solid fa-sparkles text-4xl mb-3 opacity-20"></i>
            <p className="font-bold text-sm">Nothing forged yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {images.map(img => (
              <div key={img.id} className="group relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 shadow-lg aspect-square">
                <img src={img.url} alt={img.prompt} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-5">
                  <p className="text-[10px] text-white line-clamp-2 mb-4 font-bold bg-black/50 backdrop-blur-md p-2 rounded-lg border border-white/10">{img.prompt}</p>
                  <div className="flex gap-2">
                    <button className="flex-1 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border border-white/10">
                      Download
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageGenerator;
