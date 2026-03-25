
import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';

/**
 * NeuralContext defines the intelligence capabilities of Mikasa.
 */
interface NeuralContextType {
  isThinking: boolean;
  isSpeaking: boolean;
  isTranscribing: boolean;
  think: (prompt: string, context?: string) => Promise<string>;
  speak: (text: string, voice?: string) => Promise<void>;
  stop: () => void;
  transcribe: (audioBlob: Blob) => Promise<string>;
  startSpeechStream: () => void;
  queueSpeech: (text: string, voice?: string) => void;
  endSpeechStream: () => void;
}

const NeuralContext = createContext<NeuralContextType | undefined>(undefined);

export const useMikasaNeural = () => {
  const context = useContext(NeuralContext);
  if (!context) throw new Error('useMikasaNeural must be used within a MikasaNeuralProvider');
  return context;
};

// --- Audio Decoding Helper ---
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
    for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
  }
  return buffer;
}


export const MikasaNeuralProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // State for audio queuing
  const audioQueueRef = useRef<Promise<any>>(Promise.resolve());
  const nextStartTimeRef = useRef(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    return audioContextRef.current;
  }, []);

  const generateAndQueueAudio = useCallback(async (text: string, voice: any = 'Kore'): Promise<void> => {
    if (!text.trim()) return;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audioBytes = decode(base64Audio);
        const ctx = getAudioContext();
        if (ctx.state === 'suspended') await ctx.resume();

        const audioBuffer = await decodeAudioData(audioBytes, ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        
        audioSourcesRef.current.add(source);
        
        const currentTime = ctx.currentTime;
        const startTime = nextStartTimeRef.current > currentTime ? nextStartTimeRef.current : currentTime;
        source.start(startTime);
        nextStartTimeRef.current = startTime + audioBuffer.duration;
        
        return new Promise(resolve => {
            source.onended = () => {
                audioSourcesRef.current.delete(source);
                resolve();
            };
        });
      }
    } catch (error) {
        console.error('Speech generation error:', error);
    }
  }, [ai, getAudioContext]);

  const startSpeechStream = useCallback(() => {
    audioQueueRef.current = Promise.resolve();
    nextStartTimeRef.current = 0;
    audioSourcesRef.current.forEach(source => {
        try { source.stop(); } catch(e) {}
    });
    audioSourcesRef.current.clear();
    setIsSpeaking(true);
  }, []);

  const queueSpeech = useCallback((text: string, voice?: string) => {
    audioQueueRef.current = audioQueueRef.current.then(() => generateAndQueueAudio(text, voice));
  }, [generateAndQueueAudio]);

  const endSpeechStream = useCallback(() => {
    const checkCompletion = () => {
        const ctx = getAudioContext();
        // If the next scheduled start time is in the past, we're done.
        if (nextStartTimeRef.current <= ctx.currentTime) {
            setIsSpeaking(false);
        } else {
            // Check again after the next piece of audio is supposed to end.
            const delay = (nextStartTimeRef.current - ctx.currentTime) * 1000 + 100;
            setTimeout(checkCompletion, delay);
        }
    };

    audioQueueRef.current.then(() => {
       setTimeout(checkCompletion, 100);
    }).catch(() => {
        setIsSpeaking(false);
    });
  }, [getAudioContext]);

  const stop = useCallback(() => {
    audioSourcesRef.current.forEach(source => {
        try { source.stop(); } catch(e) {}
    });
    audioSourcesRef.current.clear();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(async (text: string, voice: any = 'Kore') => {
    if (isSpeaking) return;
    startSpeechStream();
    queueSpeech(text, voice);
    endSpeechStream();
  }, [isSpeaking, startSpeechStream, queueSpeech, endSpeechStream]);

  const think = useCallback(async (prompt: string, context: string = ''): Promise<string> => {
    setIsThinking(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { systemInstruction: context }
      });
      return response.text || "I processed your request, but the output was empty.";
    } catch (error) {
      console.error('Neural Thinking Error:', error);
      return "I encountered a cognitive error while processing that deep thought.";
    } finally {
      setIsThinking(false);
    }
  }, [ai]);

  const transcribe = useCallback(async (audioBlob: Blob): Promise<string> => {
    setIsTranscribing(true);
    try {
      const audioData = await audioBlob.arrayBuffer();
      const base64Audio = encode(new Uint8Array(audioData));

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{
          role: 'user',
          parts: [{
            inlineData: {
              mimeType: 'audio/webm',
              data: base64Audio,
            }
          }, {
            text: 'Transcribe this audio. Return only the transcription text.'
          }]
        }]
      });

      return response.text || "";
    } catch (error) { 
      console.error('Error in transcription:', error);
      return "Sorry, I couldn't transcribe that.";
    } finally {
      setIsTranscribing(false);
    }
  }, [ai]);

  return (
    <NeuralContext.Provider value={{ isThinking, isSpeaking, isTranscribing, think, speak, stop, transcribe, startSpeechStream, queueSpeech, endSpeechStream }}>
      {children}
    </NeuralContext.Provider>
  );
};
