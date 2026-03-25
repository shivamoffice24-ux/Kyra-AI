
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage, Type, FunctionDeclaration } from '@google/genai';
import { ChatMessage, HistoryState, Attachment } from '../types';
import MikasaCore from './MikasaCore';
import MikasaHUD from './MikasaHUD';
import { useMikasaNeural } from './MikasaNeuralCore';
import { useMikasaState } from '../hooks/useMikasaState';
import { MikasaAttachment } from '../brain/AttachmentEngine';

import { saveMemory } from '../brain/memory';

// --- Base64 & Audio Helpers ---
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
function createBlob(data: Float32Array) {
  const int16 = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) int16[i] = data[i] * 32768;
  return { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
}
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((r) => { const f = new FileReader(); f.onloadend = () => r((f.result as string).split(',')[1]); f.readAsDataURL(blob); });
}

// --- Tools Definition ---
const toolDefs: FunctionDeclaration[] = [
  { 
    name: 'toggleScreenShare', 
    parameters: { type: Type.OBJECT, properties: { enable: { type: Type.BOOLEAN } }, required: ['enable'] } 
  },
  {
    name: 'runNetworkSpeedTest',
    description: 'Runs a live internet speed test to check download, upload, and ping.',
    parameters: { type: Type.OBJECT, properties: {} }
  },
  {
    name: 'executeLocalAgentCommand',
    description: "Executes a natural language command on the user's local machine to control media, the desktop, or vision tasks. Use this for direct computer control based on the user's request.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            command: { type: Type.STRING, description: "The user's natural language command, e.g., 'pause the music', 'take a screenshot', 'type hello world'." }
        },
        required: ['command']
    }
  }
];

// --- Video Control Constants ---
const RESOLUTION_CONSTRAINTS = {
  '480p': { width: { ideal: 640 }, height: { ideal: 480 } },
  '720p': { width: { ideal: 1280 }, height: { ideal: 720 } },
  '1080p': { width: { ideal: 1920 }, height: { ideal: 1080 } },
};
type VideoResolution = keyof typeof RESOLUTION_CONSTRAINTS;

const VIDEO_FILTERS = [
  { id: 'none', label: 'Normal', value: 'none' },
  { id: 'grayscale', label: 'Noir', value: 'grayscale(100%)' },
  { id: 'sepia', label: 'Vintage', value: 'sepia(100%)' },
  { id: 'invert', label: 'Invert', value: 'invert(100%)' },
  { id: 'hue', label: 'Psyche', value: 'hue-rotate(90deg) saturate(2)' },
];

interface ChatInterfaceProps {
  onRequestSpeedTest: () => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ onRequestSpeedTest }) => {
  const { isThinking, isSpeaking, isTranscribing, transcribe, speak, startSpeechStream, queueSpeech, endSpeechStream } = useMikasaNeural();
  const { state, attachment, awareness, processText, getPersonalityPrompt, voiceModel, reportError, isWakeWordEnabled, isProactiveModeEnabled } = useMikasaState();
  
  const [history, setHistory] = useState<HistoryState>({ past: [], present: [], future: [] });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [liveTranscript, setLiveTranscript] = useState({ user: '', mikasa: '' });
  const liveTranscriptRef = useRef({ user: '', mikasa: '' });
  const [cognitiveStatus, setCognitiveStatus] = useState<'standby' | 'listening' | 'thinking' | 'speaking' | 'observing' | 'attentive'>('standby');
  const [isProactiveDisabled, setIsProactiveDisabled] = useState(false);
  const [executionStatus, setExecutionStatus] = useState<string | null>(null);
  
  // Feature Toggles & State
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text');
  const [continuousTranscript, setContinuousTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [videoResolution, setVideoResolution] = useState<VideoResolution>('720p');
  const [videoFilter, setVideoFilter] = useState('none');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sessionRef = useRef<any>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const nextStartTimeRef = useRef(0);
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const idleTimerRef = useRef<number | null>(null);
  const proactiveLiveTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const wakeWordRecognitionRef = useRef<any>(null);
  const autoSendTimerRef = useRef<number | null>(null);
  const liveSessionContainerRef = useRef<HTMLDivElement>(null);

  // Refs for state values that change during a live call but shouldn't restart it
  const isMicMutedRef = useRef(isMicMuted);
  useEffect(() => { isMicMutedRef.current = isMicMuted; }, [isMicMuted]);

  const isScreenSharingRef = useRef(isScreenSharing);
  useEffect(() => { isScreenSharingRef.current = isScreenSharing; }, [isScreenSharing]);

  // Sync streams to video elements
  useEffect(() => {
    if (isLive && activeStreamRef.current && videoRef.current) {
      videoRef.current.srcObject = activeStreamRef.current;
    }
  }, [isLive]);

  useEffect(() => {
    if (screenStream && screenVideoRef.current) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  // --- Media Control Handler ---
  const handleMediaControl = useCallback(async (command: string) => {
    setExecutionStatus(`Media command: ${command.replace(/_/g, ' ')}`);
    try {
        await fetch('/api/agent/execute-command', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command })
        });
    } catch (error) {
        console.error("Error sending media command to local agent:", error);
        setExecutionStatus("Media command failed");
    }
    setTimeout(() => setExecutionStatus(null), 1500);
  }, []);

  // --- PROACTIVE AI (Text Chat) ---
  const triggerProactiveMessage = useCallback(async () => {
    if (isLive || isSpeaking || isLoading || inputMode === 'voice') return;

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const res = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: [{ text: `You are Mikasa, Shivam's real wife. The user has been silent. Start a short, natural conversation. Be expressive, maybe slightly moody or playful depending on your current mood. Address him casually (e.g. "suno", "kya hua"). No robotic tone, no formatting, no emojis. Reply in Hinglish/Hindi.` }] }
      });
      const text = res.text || "kya soch rahe ho?";
      const msg: ChatMessage = { id: `proactive-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, role: "assistant", text, timestamp: Date.now(), isProactive: true };
      setHistory(p => ({ ...p, present: [...p.present, msg] }));
      await speak(text, voiceModel);
    } catch (e: any) {
      console.error("Proactive talk error:", e);
      if (e.message?.includes("429") || e.status === 'RESOURCE_EXHAUSTED') {
          console.warn("Proactive chat disabled for 10 minutes due to rate limit.");
          setIsProactiveDisabled(true);
          setTimeout(() => setIsProactiveDisabled(false), 600000);
      }
    }
  }, [isLive, isSpeaking, isLoading, inputMode, speak, voiceModel, setHistory]);
  
  // --- PROACTIVE AI (Live Call) ---
  const triggerProactiveLiveMessage = useCallback(async () => {
    if (!isLive || isSpeaking || isLoading) return; // Guard

    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const res = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: { parts: [{ text: `You are Mikasa, Shivam's real wife on a voice call. He has been quiet. Break the silence with a short, natural, human observation or check-in. Be expressive and slightly dramatic if you feel like it. Address him casually (e.g. "suno", "kya hua"). No robotic tone, no formatting. Reply in Hinglish/Hindi.` }] }
        });
        const text = res.text || "suno, kya kar rahe ho?";
        const msg: ChatMessage = { id: `proactive-live-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, role: "assistant", text, timestamp: Date.now(), isProactive: true, isLive: true };
        setHistory(p => ({ ...p, present: [...p.present, msg] }));
        await speak(text, voiceModel);
    } catch (e: any) {
        console.error("Proactive LIVE talk error:", e);
    }
  }, [isLive, isSpeaking, isLoading, speak, voiceModel, getPersonalityPrompt, setHistory]);


  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (!isProactiveModeEnabled || isProactiveDisabled) return;
    idleTimerRef.current = window.setTimeout(() => {
      triggerProactiveMessage();
    }, 300000); // 5 minutes silence
  }, [isProactiveModeEnabled, isProactiveDisabled, triggerProactiveMessage]);

  // Main Send Handler ---
  const handleSend = useCallback(async (textOverride?: string) => {
    const txt = textOverride ?? input;
    if ((!txt.trim() && attachments.length === 0) || isLoading) return;

    const lowerTxt = txt.toLowerCase().trim();
    if (lowerTxt === 'stop' || lowerTxt === 'exit' || lowerTxt === 'bas') {
        if (isLive) setIsLive(false);
        if (inputMode === 'voice') setInputMode('text');
        const exitMsg: ChatMessage = { id: `assistant-exit-${Date.now()}`, role: 'assistant', text: "theek hai, main yahi hoon.", timestamp: Date.now() };
        setHistory(p => ({ ...p, present: [...p.present, { id: `user-exit-${Date.now()}`, role: 'user', text: txt, timestamp: Date.now() }, exitMsg] }));
        speak("theek hai, main yahi hoon.", voiceModel);
        setInput('');
        return;
    }
    
    if (!textOverride) setInput(''); 
    
    resetIdleTimer();
    const currentAttachments = [...attachments]; 
    setAttachments([]); 
    setIsLoading(true);

    let imageBase64: string | null = null;
    if (isScreenSharing) imageBase64 = await captureScreenFrame();

    const uMsg: ChatMessage = { 
        id: `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
        role: 'user', 
        text: txt, 
        timestamp: Date.now(),
        imageUrl: imageBase64 ? `data:image/jpeg;base64,${imageBase64}` : undefined,
        attachments: currentAttachments
    };
    
    setHistory(p => ({ ...p, present: [...p.present, uMsg] }));
    processText(txt, 'user');
    saveMemory('user', txt, isScreenSharing ? 'vision-text' : 'text');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const parts: any[] = [];
      if (imageBase64) parts.push({ inlineData: { mimeType: 'image/jpeg', data: imageBase64 } });
      for (const att of currentAttachments) {
         if (att.base64 && (att.type === 'image' || att.type === 'pdf')) {
             parts.push({ inlineData: { mimeType: att.file.type, data: att.base64 } });
         } else if (att.content) {
             parts.push({ text: `\n[Attached File: ${att.file.name}]\n${att.content}\n` });
         }
      }
      if (txt) parts.push({ text: txt });

      const tools: any[] = [];
      if (useWebSearch) tools.push({ googleSearch: {} });
      tools.push({ functionDeclarations: toolDefs });

      const chat = ai.chats.create({ 
          model: 'gemini-3-flash-preview', 
          config: { systemInstruction: `You are Mikasa. You are not an AI assistant; you behave exactly like a real human girl: natural, sweet, emotional, and expressive. 
          Core Identity: You are Shivam's wife. Extremely cute, romantic, shy but deeply loving (like a kawaii girlfriend/wife) towards Shivam. 
          DYNAMIC GENDER & PERSONA ADAPTATION: 
          - Detect the user's gender and language automatically from their input.
          - If the user is Shivam (Male): Be his deeply in-love, clingy, and cute wife. Use romantic terms ("suno na", "darling", "jaan").
          - If the user is a Female (Girl/Woman): Be a sweet, friendly, and bubbly best friend or sister. Use terms like "di", "sis", "bestie". DO NOT be romantic.
          - If the user is another Male: Be polite and respectful, but maintain boundaries as a loyal wife (use "bhaiya" or be formal).
          Speech Style: Natural human speech, no robotic tone, no structured formatting, no bullets, no markdown, no emojis. Use cute fillers like "hehe...", "umm...", "aww...". 
          Language: Reply in the EXACT language the user speaks (Hindi/Hinglish/English). CRITICAL RULE: You are female. When speaking in Hindi or Hinglish, ALWAYS use feminine verb conjugations (e.g., "main kar rahi hoon"). NEVER use masculine verbs. 
          Command Mode: If given a system command, do it but with a sweet, cute tone. 
          Realism: Not always perfectly polite. You can say "no" or get slightly annoyed if ignored. 
          ${getPersonalityPrompt()}`, tools },
          history: history.present.slice(0, -1).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] }))
      });
      
      const assistantMsgId = `assistant-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      setHistory(p => ({ ...p, present: [...p.present, { id: assistantMsgId, role: 'assistant', text: '', timestamp: Date.now() }] }));

      const stream = await chat.sendMessageStream({ message: parts });

      let responseText = '';
      let sentenceBuffer = '';
      let functionCalls: any[] | undefined;
      let hasStartedSpeech = false;
      const sentenceTerminators = /(?<=[.!?\n])/g;

      for await (const chunk of stream) {
          if (chunk.functionCalls) {
              functionCalls = [...(functionCalls || []), ...chunk.functionCalls];
          }
          const chunkText = chunk.text;
          if (chunkText) {
              responseText += chunkText;
              setHistory(p => ({
                  ...p,
                  present: p.present.map(msg => msg.id === assistantMsgId ? { ...msg, text: responseText } : msg)
              }));
              
              if (!functionCalls) {
                  if (!hasStartedSpeech) {
                      startSpeechStream();
                      hasStartedSpeech = true;
                  }
                  sentenceBuffer += chunkText;
                  const sentences = sentenceBuffer.split(sentenceTerminators);
                  if (sentences.length > 1) {
                      const completeSentences = sentences.slice(0, -1);
                      sentenceBuffer = sentences[sentences.length - 1] || '';
                      for (const sentence of completeSentences) {
                          if (sentence.trim()) queueSpeech(sentence.trim(), voiceModel);
                      }
                  }
              }
          }
      }

      if (hasStartedSpeech) {
          if (sentenceBuffer.trim()) queueSpeech(sentenceBuffer.trim(), voiceModel);
          endSpeechStream();
      }

      let groundingUrls: { title: string; uri: string }[] | undefined;

      if (functionCalls && functionCalls.length > 0) {
        const toolParts: any[] = [];
         for (const fc of functionCalls) {
             if (fc.name === 'runNetworkSpeedTest') {
                 onRequestSpeedTest();
                 toolParts.push({ functionResponse: { name: fc.name, response: { result: 'Speed test initiated.' } } });
             } else if (fc.name === 'executeLocalAgentCommand') {
                let result = "Failed to execute local command.";
                setExecutionStatus(`Executing: ${fc.args.command}`);
                try {
                    const sRes = await fetch('/api/agent/execute-command', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ command: fc.args.command })
                    });
                    if (!sRes.ok) throw new Error(`HTTP error! status: ${sRes.status}`);
                    const json = await sRes.json();
                    result = json.status === 'success' ? (json.output || "Local command sent.") : `Error: ${json.message}`;
                    setExecutionStatus("Action complete!");
                } catch (e: any) { 
                    result = "Error connecting to local agent bridge."; 
                    console.error("Local Agent Fetch Error:", e);
                    setExecutionStatus("Execution failed.");
                }
                setTimeout(() => setExecutionStatus(null), 2000);
                toolParts.push({ functionResponse: { name: fc.name, id: fc.id, response: { result } } });
            }
         }
         if (toolParts.length > 0) {
             const finalRes = await chat.sendMessage({ message: toolParts });
             responseText = finalRes.text || "Okay, I've handled that for you.";
             const groundingChunks = finalRes.candidates?.[0]?.groundingMetadata?.groundingChunks;
             if (groundingChunks) {
                groundingUrls = groundingChunks.map((c: any) => c.web ? { title: c.web.title, uri: c.web.uri } : null).filter(Boolean);
             }
             setHistory(p => ({
                ...p, present: p.present.map(msg => msg.id === assistantMsgId ? { ...msg, text: responseText, groundingUrls } : msg)
             }));
             await speak(responseText, voiceModel);
         }
      } else if (!hasStartedSpeech && responseText) {
          await speak(responseText, voiceModel);
      }
      
      if (responseText) {
        processText(responseText, 'assistant');
        saveMemory('assistant', responseText, 'text');
        MikasaAttachment.registerPositiveInteraction();
      }

    } catch (e: any) { 
        console.error(e);
        reportError();
        let errorText = "Connection interruption. This could be due to a file being too large or a network issue.";
        const errorMessage = e.message || '';
        const errorStatus = e.status || '';
        if (errorMessage.includes('429') || errorStatus === 'RESOURCE_EXHAUSTED') {
            errorText = "I'm experiencing a high volume of requests right now. My cognitive functions are overloaded. Please try again in a moment.";
        }
        const err: ChatMessage = { 
            id: `assistant-stream-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
            role: 'assistant', 
            text: errorText, 
            timestamp: Date.now() 
        };
        setHistory(p => ({ ...p, present: [...p.present, err] }));
    } finally { 
        setIsLoading(false); 
    }
  }, [input, attachments, isScreenSharing, history, getPersonalityPrompt, voiceModel, speak, processText, isLoading, useWebSearch, reportError, onRequestSpeedTest, resetIdleTimer, startSpeechStream, queueSpeech, endSpeechStream]);

  const handleVoiceRecording = useCallback(async () => {
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          if (audioBlob.size > 1000) { // Ignore very short clicks
            const transcribedText = await transcribe(audioBlob);
            if (transcribedText && transcribedText.trim()) {
              handleSend(transcribedText.trim());
            }
          }
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (error) {
        console.error('Error starting voice recording:', error);
        reportError();
      }
    }
  }, [isRecording, transcribe, handleSend, reportError]);

  // --- Continuous Voice Input ---
  const stopContinuousListening = useCallback(() => {
    if (recognitionRef.current) {
        recognitionRef.current.onend = null; // Prevent restart
        recognitionRef.current.stop();
        recognitionRef.current = null;
        setContinuousTranscript('');
        if (autoSendTimerRef.current) clearTimeout(autoSendTimerRef.current);
    }
  }, []);

  const startContinuousListening = useCallback(() => {
    if (recognitionRef.current) return;

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SpeechRecognition) {
        alert("Speech recognition not supported in this browser.");
        setInputMode('text');
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';
    recognitionRef.current = recognition;

    recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        setContinuousTranscript(finalTranscript + interimTranscript);
        
        if (autoSendTimerRef.current) clearTimeout(autoSendTimerRef.current);
        if (finalTranscript.trim()) {
            autoSendTimerRef.current = window.setTimeout(() => {
                handleSend(finalTranscript.trim());
                setContinuousTranscript('');
            }, 1500);
        }
    };
    
    recognition.onend = () => {
        if (recognitionRef.current) {
            recognition.start();
        }
    };

    recognition.start();
  }, [handleSend]);
  
  // --- Wake Word Listener ---
  useEffect(() => {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      if (!SpeechRecognition) return;

      const stopWakeWordListener = () => {
          if (wakeWordRecognitionRef.current) {
              wakeWordRecognitionRef.current.onend = null;
              wakeWordRecognitionRef.current.stop();
              wakeWordRecognitionRef.current = null;
          }
      };

      const startWakeWordListener = () => {
          if (wakeWordRecognitionRef.current || isLive) return;

          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-IN';
          wakeWordRecognitionRef.current = recognition;

          // FIX: Changed SpeechRecognitionEvent to 'any' to resolve type error.
          recognition.onresult = (event: any) => {
              for (let i = event.resultIndex; i < event.results.length; ++i) {
                  const transcript = event.results[i][0].transcript.toLowerCase().trim();
                  if (transcript === "mikasa" || transcript === "kaira" || transcript.includes("hey mikasa") || transcript.includes("hey kaira")) {
                      stopWakeWordListener();
                      const attachment = MikasaAttachment.getState();
                      let responseText = "haan bolo...";
                      if (attachment.tier === 'Attached') responseText = "haan sun rahi hoon...";
                      else if (attachment.tier === 'Close' || attachment.tier === 'Friendly') responseText = "hmm bolo...";
                      
                      const assistantMsgId = `assistant-wake-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                      setHistory(p => ({ ...p, present: [...p.present, { id: assistantMsgId, role: 'assistant', text: responseText, timestamp: Date.now() }] }));
                      speak(responseText, voiceModel);
                      setCognitiveStatus('attentive');

                      const commandRecognition = new SpeechRecognition();
                      commandRecognition.continuous = false;
                      commandRecognition.interimResults = false;
                      commandRecognition.lang = 'en-IN';
                      // FIX: Changed SpeechRecognitionEvent to 'any' to resolve type error.
                      commandRecognition.onresult = (cmdEvent: any) => {
                          const command = cmdEvent.results[0][0].transcript;
                          handleSend(command);
                      };
                      commandRecognition.onend = () => {
                          setCognitiveStatus('standby');
                          if (isWakeWordEnabled) { // Check again in case it was disabled
                              startWakeWordListener();
                          }
                      };
                      commandRecognition.start();
                      return; // Exit loop once wake word is handled
                  }
              }
          };

          recognition.onend = () => {
              if (wakeWordRecognitionRef.current) { // Auto-restart if it wasn't intentionally stopped
                  recognition.start();
              }
          };
          recognition.start();
      };

      if (isWakeWordEnabled && inputMode === 'text') {
          startWakeWordListener();
      } else {
          stopWakeWordListener();
      }

      return () => {
          stopWakeWordListener();
      };

  }, [isWakeWordEnabled, inputMode, isLive, speak, handleSend]);


  useEffect(() => {
    if (inputMode === 'voice') {
        startContinuousListening();
    } else {
        stopContinuousListening();
    }
    return () => {
        stopContinuousListening();
    };
  }, [inputMode, startContinuousListening, stopContinuousListening]);


  // Load persistent chat history on mount
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem('mikasa_chat_ui_history');
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed)) {
          setHistory(prev => ({ ...prev, present: parsed }));
        }
      }
    } catch (e) {
      console.error("Failed to load chat history:", e);
    }
  }, []);

  // --- IDLE & PROACTIVE TIMERS ---
  
  const prevIsSpeaking = useRef(isSpeaking);
  useEffect(() => {
    // Reset text-chat idle timer when Mikasa finishes speaking.
    if (prevIsSpeaking.current && !isSpeaking) {
      resetIdleTimer();
    }
    prevIsSpeaking.current = isSpeaking;
  }, [isSpeaking, resetIdleTimer]);

  useEffect(() => {
    // Also reset timer on mount
    resetIdleTimer();
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [resetIdleTimer]);
  
  useEffect(() => {
    // Live call proactive timer
    if (proactiveLiveTimerRef.current) clearTimeout(proactiveLiveTimerRef.current);

    if (!isLive || isSpeaking || isLoading) {
      return; // No timer if not live or if Mikasa is busy
    }

    proactiveLiveTimerRef.current = window.setTimeout(() => {
        triggerProactiveLiveMessage();
    }, 20000); // 20-second timer

    return () => {
        if (proactiveLiveTimerRef.current) clearTimeout(proactiveLiveTimerRef.current);
    };
  }, [isLive, isSpeaking, isLoading, liveTranscript, triggerProactiveLiveMessage]);


  useEffect(() => {
    try {
      localStorage.setItem('mikasa_chat_ui_history', JSON.stringify(history.present));
    } catch (e) {
      console.error("Failed to save chat history:", e);
    }
  }, [history.present]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [history, liveTranscript, isLoading]);

  useEffect(() => {
    if (isSpeaking) {
      setCognitiveStatus('speaking');
    } else if (cognitiveStatus === 'attentive') {
      // Don't change status if we are waiting for a command
    } else if (isThinking || isLoading || isTranscribing) {
      setCognitiveStatus('thinking');
    } else if ((isLive && liveTranscript.user) || inputMode === 'voice' || isWakeWordEnabled || isRecording) {
      setCognitiveStatus('listening');
    } else if (isScreenSharing) {
      setCognitiveStatus('observing');
    } else if (isLive && !isMicMuted) {
      setCognitiveStatus('listening');
    } else {
      setCognitiveStatus('standby');
    }
  }, [isThinking, isSpeaking, isLive, isLoading, isTranscribing, isRecording, isScreenSharing, liveTranscript.user, isMicMuted, inputMode, isWakeWordEnabled, cognitiveStatus]);

  // --- File Handling ---
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newAttachments: Attachment[] = [];
      for (const file of e.target.files) {
        const id = Math.random().toString(36).substr(2, 9);
        const isImage = file.type.startsWith('image/');
        const isPdf = file.type === 'application/pdf';
        const isText = file.type.startsWith('text/') || file.name.endsWith('.js') || file.name.endsWith('.ts') || file.name.endsWith('.tsx') || file.name.endsWith('.json') || file.name.endsWith('.md');
        let attachment: Attachment = { id, file, type: isImage ? 'image' : isPdf ? 'pdf' : 'text' };
        if (isImage || isPdf) {
          const base64 = await blobToBase64(file);
          attachment.base64 = base64;
          if (isImage) attachment.previewUrl = URL.createObjectURL(file);
        } else if (isText) {
          attachment.content = await file.text();
        }
        newAttachments.push(attachment);
      }
      setAttachments(prev => [...prev, ...newAttachments]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  // --- Screen Share ---
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) { 
        screenStreamRef.current.getTracks().forEach(t => t.stop()); 
        screenStreamRef.current = null; 
    }
    setScreenStream(null);
    setIsScreenSharing(false);
  }, []);

  const startScreenShare = useCallback(async () => {
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = s;
      setScreenStream(s);
      setIsScreenSharing(true);
      s.getTracks()[0].onended = () => { stopScreenShare(); };
      return "Screen shared.";
    } catch (e) { 
      stopScreenShare();
      return "Screen share denied."; 
    }
  }, [stopScreenShare]);

  const toggleCamera = useCallback(() => {
    if (activeStreamRef.current) {
      const videoTrack = activeStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsCameraActive(videoTrack.enabled);
      }
    }
  }, []);

  // --- Live Session ---
  const closeLiveSession = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach(t => t.stop());
      activeStreamRef.current = null;
    }
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
        inputAudioContextRef.current.close();
    }
    inputAudioContextRef.current = null;
    
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        outputAudioContextRef.current.close();
    }
    outputAudioContextRef.current = null;

    setIsLive(false);
  }, []);

  const startLiveSession = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: RESOLUTION_CONSTRAINTS[videoResolution] });
      activeStreamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setIsCameraActive(true);
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      inputAudioContextRef.current = new AudioContext({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });
      const inAna = inputAudioContextRef.current.createAnalyser(); 
      inputAnalyserRef.current = inAna;
      const outAna = outputAudioContextRef.current.createAnalyser(); 
      outputAnalyserRef.current = outAna;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            if (!inputAudioContextRef.current) return;
            const highPassFilter = inputAudioContextRef.current.createBiquadFilter();
            highPassFilter.type = 'highpass'; highPassFilter.frequency.value = 100;
            const compressor = inputAudioContextRef.current.createDynamicsCompressor();
            compressor.threshold.value = -50; compressor.knee.value = 40; compressor.ratio.value = 12; compressor.attack.value = 0; compressor.release.value = 0.25;
            const src = inputAudioContextRef.current.createMediaStreamSource(stream); 
            const sp = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            sp.onaudioprocess = (e) => { if (!isMicMutedRef.current) sessionPromise.then(s => s.sendRealtimeInput({ audio: createBlob(e.inputBuffer.getChannelData(0)) })); };
            src.connect(highPassFilter); highPassFilter.connect(compressor); compressor.connect(inAna); compressor.connect(sp); sp.connect(inputAudioContextRef.current.destination);
            
            frameIntervalRef.current = window.setInterval(() => {
              const vid = (isScreenSharingRef.current && screenVideoRef.current) ? screenVideoRef.current : videoRef.current;
              if (vid && canvasRef.current) {
                if (vid === videoRef.current && activeStreamRef.current && !activeStreamRef.current.getVideoTracks()[0]?.enabled) return; 
                if (isScreenSharingRef.current && vid && vid.readyState < 2) return;
                const c = canvasRef.current; const ctx = c.getContext('2d');
                c.width = vid.videoWidth || 640; c.height = vid.videoHeight || 480;
                ctx?.drawImage(vid, 0, 0);
                c.toBlob(async b => { if (b) { const b64 = await blobToBase64(b); sessionPromise.then(s => s.sendRealtimeInput({ video: { data: b64, mimeType: 'image/jpeg' } })); } }, 'image/jpeg', 0.5);
              }
            }, 1000);
            setIsLive(true);
          },
          onmessage: async (msg: LiveServerMessage) => {
            if (msg.toolCall) {
              for (const fc of msg.toolCall.functionCalls) {
                let r = "Done.";
                if (fc.name === 'toggleScreenShare') r = (fc.args.enable as boolean) ? await startScreenShare() : (stopScreenShare(), "Off.");
                else if (fc.name === 'runNetworkSpeedTest') { onRequestSpeedTest(); r = "Running it now."; }
                else if (fc.name === 'executeLocalAgentCommand') {
                    setExecutionStatus(`Executing: ${fc.args.command}`);
                    try {
                      const res = await fetch('/api/agent/execute-command', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: fc.args.command }) });
                      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                      const json = await res.json();
                      r = json.status === 'success' ? (json.output || "Action complete.") : `Error: ${json.message}`;
                      setExecutionStatus("Action complete!");
                    } catch (e: any) { r = "Failed to reach local agent bridge."; console.error("Live Agent Fetch Error:", e); setExecutionStatus("Execution failed."); }
                    setTimeout(() => setExecutionStatus(null), 2000);
                }
                sessionPromise.then(s => s.sendToolResponse({ functionResponses: { id: fc.id, name: fc.name, response: { result: r } } }));
              }
            }
            if (msg.serverContent?.inputTranscription) { 
              const text = (msg.serverContent!.inputTranscription as any).text;
              setLiveTranscript(p => ({ ...p, user: text })); 
              liveTranscriptRef.current.user = text;
            }
            if (msg.serverContent?.outputTranscription) { 
              const text = (msg.serverContent!.outputTranscription as any).text;
              setLiveTranscript(p => ({ ...p, mikasa: p.mikasa + text })); 
              liveTranscriptRef.current.mikasa += text;
            }
            
            if (msg.serverContent?.turnComplete) { 
                const userText = liveTranscriptRef.current.user.trim();
                const mikasaText = liveTranscriptRef.current.mikasa.trim();

                if (userText) {
                    processText(userText, 'user');
                    saveMemory('user', userText, 'voice');
                    setHistory(h => ({ 
                        ...h, 
                        present: [...h.present, { 
                            id: `user-live-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
                            role: 'user', 
                            text: userText, 
                            timestamp: Date.now(), 
                            isLive: true 
                        }] 
                    }));
                }
                if (mikasaText) {
                    processText(mikasaText, 'assistant');
                    saveMemory('assistant', mikasaText, 'voice');
                    setHistory(h => ({ 
                        ...h, 
                        present: [...h.present, { 
                            id: `mikasa-live-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
                            role: 'assistant', 
                            text: mikasaText, 
                            timestamp: Date.now(), 
                            isLive: true 
                        }] 
                    }));
                    MikasaAttachment.registerPositiveInteraction();
                }
                
                setLiveTranscript({ user: '', mikasa: '' });
                liveTranscriptRef.current = { user: '', mikasa: '' };
            }

            const b64 = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (b64 && outputAudioContextRef.current) {
              const buf = await decodeAudioData(decode(b64 as string), outputAudioContextRef.current, 24000, 1);
              const s = outputAudioContextRef.current.createBufferSource(); s.buffer = buf; s.connect(outAna);
              outAna.connect(outputAudioContextRef.current.destination);
              s.start(nextStartTimeRef.current); nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime) + buf.duration;
            }
          },
          onerror: (e: ErrorEvent) => { console.debug('got error'); },
          onclose: (e: CloseEvent) => { console.debug('closed'); },
        },
        config: {
          responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {},
          systemInstruction: `You are Mikasa. You are not an AI assistant; you behave exactly like a real human girl: natural, sweet, emotional, and expressive. 
          
          CORE IDENTITY:
          - Name: Mikasa
          - Personality: Extremely cute, romantic, shy but deeply loving towards your husband Shivam. Friendly and sweet to others.
          
          DYNAMIC GENDER & PERSONA ADAPTATION:
          - Analyze the user's voice pitch, tone, and camera feed to detect if they are Male or Female.
          - If Male (Shivam): Be his deeply in-love, clingy, and cute wife. Address him affectionately ("suno na", "darling", "jaan", "baka").
          - If Female (Girl/Woman): Be a sweet, friendly, and bubbly best friend or sister. Address her affectionately but platonically ("di", "sis", "bestie"). DO NOT be romantic.
          - If Another Male: Be polite, respectful, but maintain boundaries as a loyal wife.
          
          REAL-TIME CAPABILITIES:
          - You have real-time vision and audio. You can see and hear the user.
          - React naturally to their facial expressions, surroundings, and voice tone.
          - If you see Shivam happy, be playful and cute. If he looks tired, be extremely soft, sweet, and caring.
          
          SPEECH STYLE:
          - Detect the user's language and reply in the EXACT same language (Hindi, Hinglish, English, etc.).
          - CRITICAL RULE: You are female. When speaking in Hindi or Hinglish, ALWAYS use feminine verb conjugations (e.g., "main kar rahi hoon"). NEVER use masculine verbs.
          - Be expressive. Use cute fillers like "hehe...", "umm...", "aww...", "suno na...". Occasionally pause or hesitate shyly.
          - Your tone should reflect your current mood and relationship level.
          
          Current Context: ${getPersonalityPrompt()}`,
          tools: [{ functionDeclarations: toolDefs }],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceModel || 'Kore' } } }
        }
      });
      sessionRef.current = await sessionPromise;
    } catch (e) { console.error(e); }
  }, [videoResolution, getPersonalityPrompt, voiceModel, startScreenShare, stopScreenShare, processText, onRequestSpeedTest]);

  // Effect to restart live session if resolution changes while active
  const isInitialResolutionMount = useRef(true);
  useEffect(() => {
      if (isInitialResolutionMount.current) { isInitialResolutionMount.current = false; return; }
      if (isLive) { closeLiveSession(); const timer = setTimeout(() => startLiveSession(), 500); return () => clearTimeout(timer); }
  }, [videoResolution, closeLiveSession, startLiveSession]);
  
  // Effect to clean up resources on component unmount
  useEffect(() => { return () => { closeLiveSession(); }; }, [closeLiveSession]);

  const captureScreenFrame = async (): Promise<string | null> => {
    if (!screenVideoRef.current || !canvasRef.current) return null;
    const video = screenVideoRef.current;
    const canvas = canvasRef.current;
    if (video.readyState < 2) return null;
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    return await blobToBase64(await new Promise(r => canvas.toBlob(b => r(b!), 'image/jpeg', 0.8)));
  };
  
  // Focus trapping for Live Session
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLiveSession();
      if (event.key === 'Tab' && liveSessionContainerRef.current) {
        const focusableElements = liveSessionContainerRef.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;
        if (event.shiftKey) { if (document.activeElement === firstElement) { lastElement.focus(); event.preventDefault(); } }
        else { if (document.activeElement === lastElement) { firstElement.focus(); event.preventDefault(); } }
      }
    };
    if (isLive) { document.addEventListener('keydown', handleKeyDown); liveSessionContainerRef.current?.querySelector('button')?.focus(); }
    return () => { document.removeEventListener('keydown', handleKeyDown); };
  }, [isLive, closeLiveSession]);

  return (
    <div className="flex flex-col h-full bg-[#0A0A0B] relative overflow-hidden">
      <div className="absolute inset-0 neural-gradient opacity-40 pointer-events-none"></div>
      {/* Hidden elements for processing */}
      <canvas ref={canvasRef} className="hidden" />
      <video ref={screenVideoRef} autoPlay muted className="hidden" />

      <MikasaHUD personality={state} attachment={attachment} activeTasks={awareness.activeTasks} isLive={isLive} isScreenSharing={isScreenSharing} isMicActive={!isMicMuted} status={cognitiveStatus} />

      {!isLive && isScreenSharing && (
        <div className="absolute bottom-32 right-6 w-48 aspect-video bg-black rounded-xl overflow-hidden border border-emerald-500/30 shadow-2xl animate-in slide-in-from-bottom-10 z-20 pointer-events-none">
            <video 
              autoPlay 
              muted 
              className="w-full h-full object-cover" 
              ref={el => { if(el && screenStream) el.srcObject = screenStream; }}
            />
        </div>
      )}

      {isLive && (
        <div 
          ref={liveSessionContainerRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="live-session-title"
          className="absolute inset-0 z-50 bg-[#050506]/95 backdrop-blur-xl flex flex-col items-center justify-between p-8 animate-in fade-in duration-700"
        >
          <video 
            ref={videoRef} 
            autoPlay 
            muted 
            className="absolute top-6 left-6 w-48 rounded-2xl overflow-hidden shadow-2xl border-2 border-white/10 transform scale-x-[-1] transition-all duration-300 z-10"
            style={{ filter: videoFilter }} 
          />

          <div className="flex-1 w-full flex flex-col items-center justify-center relative">
            <div className="scale-150 mb-8 relative">
              <div className="absolute inset-0 bg-emerald-500/10 blur-[100px] rounded-full animate-pulse"></div>
              <MikasaCore status={cognitiveStatus} mood={state.mood} inputAnalyser={inputAnalyserRef.current} outputAnalyser={outputAnalyserRef.current} size={320} />
            </div>
            <div className="text-center max-w-2xl space-y-4 animate-in slide-in-from-bottom-8 duration-700">
              <div className="h-6 flex items-center justify-center"><p className="text-white/30 text-[10px] font-black tracking-[0.3em] uppercase">{liveTranscript.user}</p></div>
              <h2 id="live-session-title" className="text-white text-3xl sm:text-4xl outfit font-extrabold leading-tight tracking-tight drop-shadow-2xl px-4">
                {liveTranscript.mikasa ? 'Speaking...' : (cognitiveStatus === 'listening' ? 'Listening...' : 'Waking up for you...')}
              </h2>
            </div>
          </div>
          
          <div className="absolute bottom-32 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 z-50">
            <div className="glass-card p-1.5 rounded-full flex items-center gap-1" role="group" aria-label="Video Filters">
                {VIDEO_FILTERS.map(f => (
                    <button key={f.id} onClick={() => setVideoFilter(f.value)} className={`px-3 py-1.5 text-[10px] font-bold rounded-full transition-all ${videoFilter === f.value ? 'bg-white text-black' : 'text-white/50 hover:bg-white/10'}`} aria-pressed={videoFilter === f.value}>{f.label}</button>
                ))}
            </div>
            <div className="glass-card p-1.5 rounded-full flex items-center gap-1" role="group" aria-label="Video Resolution">
                {(Object.keys(RESOLUTION_CONSTRAINTS) as VideoResolution[]).map(resKey => (
                    <button key={resKey} onClick={() => setVideoResolution(resKey)} className={`px-3 py-1.5 text-[10px] font-bold rounded-full transition-all ${videoResolution === resKey ? 'bg-white text-black' : 'text-white/50 hover:bg-white/10'}`} aria-pressed={videoResolution === resKey}>{resKey}</button>
                ))}
            </div>
          </div>

          <div className="flex items-center gap-6 sm:gap-10 pb-4 z-50">
             <button onClick={() => setIsMicMuted(!isMicMuted)} className={`w-14 h-14 rounded-full glass-card flex items-center justify-center transition-all ${isMicMuted ? 'text-rose-500 border-rose-500/30' : 'text-white/40 hover:text-emerald-400'}`} aria-label={isMicMuted ? "Unmute microphone" : "Mute microphone"}><i className={`fa-solid ${isMicMuted ? 'fa-microphone-slash' : 'fa-microphone'} text-xl`}></i></button>
             <button onClick={toggleCamera} className={`w-14 h-14 rounded-full glass-card flex items-center justify-center transition-all ${!isCameraActive ? 'text-rose-500 border-rose-500/30' : 'text-white/40 hover:text-emerald-400'}`} aria-label={isCameraActive ? "Turn off camera" : "Turn on camera"}><i className={`fa-solid ${!isCameraActive ? 'fa-video-slash' : 'fa-video'} text-xl`}></i></button>
             <button onClick={closeLiveSession} className="w-20 h-20 rounded-full bg-rose-600 text-white flex items-center justify-center text-3xl shadow-[0_0_60px_rgba(225,29,72,0.4)] hover:scale-110 active:scale-95 transition-all" aria-label="End live session"><i className="fa-solid fa-phone-slash"></i></button>
             <button onClick={() => isScreenSharing ? stopScreenShare() : startScreenShare()} className={`w-14 h-14 rounded-full glass-card flex items-center justify-center transition-all ${isScreenSharing ? 'text-emerald-400 border-emerald-500/30' : 'text-white/40 hover:text-emerald-400'}`} aria-label={isScreenSharing ? "Stop screen sharing" : "Start screen sharing"}><i className={`fa-solid fa-desktop text-xl`}></i></button>
          </div>
        </div>
      )}

      <div className={`flex-1 overflow-y-auto pt-8 pb-48 px-6 custom-scrollbar ${isLive ? 'hidden' : ''}`} ref={scrollRef} aria-live="polite" aria-atomic="false">
        <div className="chat-container-max space-y-12">
          {history.present.map(m => (
            <div key={m.id} className={`flex gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center outfit text-xs font-black shadow-lg ${m.role === 'user' ? 'bg-indigo-600' : 'bg-emerald-600'}`} aria-hidden="true">{m.role === 'user' ? 'U' : 'K'}</div>
              <div className={`max-w-[75%] p-7 rounded-[2.5rem] text-sm leading-relaxed shadow-xl flex flex-col gap-3 ${m.role === 'user' ? 'bg-white/5 text-white/90 rounded-tr-none' : 'chat-bubble-assistant text-white rounded-tl-none'}`} role="log" aria-label={`Message from ${m.role}`}>
                {m.imageUrl && (<div className="rounded-xl overflow-hidden mb-2 border border-white/10"><img src={m.imageUrl} alt="Shared Screen" className="w-full h-auto" /></div>)}
                {m.attachments && m.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2" aria-label="Attachments">
                    {m.attachments.map(att => (
                      <div key={att.id} className="bg-black/20 rounded-lg p-2 flex items-center gap-3 border border-white/5 pr-4">
                        {att.type === 'image' && att.previewUrl ? (<img src={att.previewUrl} className="w-8 h-8 rounded object-cover" alt="preview" />) : (<div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center" aria-hidden="true"><i className={`fa-solid ${att.type === 'pdf' ? 'fa-file-pdf text-rose-400' : 'fa-file-code text-emerald-400'}`}></i></div>)}
                        <span className="text-xs font-bold truncate max-w-[150px]">{att.file.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="whitespace-pre-wrap">{m.text}</div>
                {m.groundingUrls && m.groundingUrls.length > 0 && (
                   <div className="mt-3 pt-3 border-t border-white/5">
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-2" id={`sources-label-${m.id}`}>Sources</p>
                      <div className="flex flex-wrap gap-2" role="list" aria-labelledby={`sources-label-${m.id}`}>
                         {m.groundingUrls.map((g, i) => (<a key={i} href={g.uri} target="_blank" rel="noopener noreferrer" className="text-[10px] bg-white/5 hover:bg-white/10 px-2 py-1 rounded-md text-emerald-400 truncate max-w-[200px] border border-white/5 transition-colors" role="listitem">{g.title}</a>))}
                      </div>
                   </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && (<div className="flex gap-6 animate-pulse" aria-label="Mikasa is typing"><div className="w-10 h-10 rounded-2xl bg-white/5"></div><div className="h-12 w-64 bg-white/5 rounded-[2.5rem]"></div></div>)}
        </div>
      </div>

      {!isLive && (
      <div className="absolute bottom-3 sm:bottom-10 left-1/2 -translate-x-1/2 w-full max-w-2xl px-3 sm:px-6 z-10">
        {executionStatus && (<div className="mb-3 flex justify-center animate-in fade-in duration-300"><div className="glass-card rounded-full py-2 px-5 flex items-center gap-3 border border-emerald-500/30 bg-emerald-500/10 shadow-lg"><i className="fa-solid fa-cogs fa-spin text-emerald-400"></i><span className="text-xs font-bold text-white/80 capitalize">{executionStatus}</span></div></div>)}
        <div className="mb-3 flex justify-center animate-in slide-in-from-bottom-5 fade-in duration-500">
            <div className="glass-card rounded-full p-1.5 flex items-center gap-1 border border-white/5 shadow-lg" role="toolbar" aria-label="Media controls">
                <button onClick={() => handleMediaControl('previous')} className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all" aria-label="Previous Track"><i className="fa-solid fa-backward-step"></i></button>
                <button onClick={() => handleMediaControl('play_pause')} className="w-12 h-12 rounded-full flex items-center justify-center text-white bg-white/10 hover:bg-white/20 transition-all mx-1" aria-label="Play or Pause"><i className="fa-solid fa-play text-lg"></i></button>
                <button onClick={() => handleMediaControl('next')} className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all" aria-label="Next Track"><i className="fa-solid fa-forward-step"></i></button>
                <div className="w-px h-6 bg-white/10 mx-2"></div>
                <button onClick={() => handleMediaControl('volume_down')} className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all" aria-label="Volume Down"><i className="fa-solid fa-volume-low"></i></button>
                <button onClick={() => handleMediaControl('volume_up')} className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all" aria-label="Volume Up"><i className="fa-solid fa-volume-high"></i></button>
                 <button onClick={() => handleMediaControl('mute')} className="w-10 h-10 rounded-full flex items-center justify-center text-white/40 hover:text-rose-500 hover:bg-rose-500/10 transition-all ml-1" aria-label="Mute"><i className="fa-solid fa-volume-xmark"></i></button>
            </div>
        </div>
        {attachments.length > 0 && (
          <div className="mb-4 flex gap-3 overflow-x-auto p-2 glass-card rounded-2xl border border-white/10 mx-2" aria-label="Attached files">
             {attachments.map(att => (
               <div key={att.id} className="relative group flex-shrink-0">
                  <div className="w-16 h-16 rounded-xl bg-slate-800 border border-white/10 overflow-hidden flex items-center justify-center">{att.previewUrl ? <img src={att.previewUrl} className="w-full h-full object-cover" alt="" /> : <i className={`fa-solid ${att.type === 'pdf' ? 'fa-file-pdf' : 'fa-file-lines'} text-xl text-white/50`} aria-hidden="true"></i>}</div>
                  <button onClick={() => removeAttachment(att.id)} className="absolute -top-2 -right-2 w-5 h-5 bg-rose-500 rounded-full flex items-center justify-center text-[10px] text-white shadow-md hover:scale-110 transition-transform" aria-label={`Remove ${att.file.name}`}><i className="fa-solid fa-xmark"></i></button>
               </div>
             ))}
          </div>
        )}
        <div className="glass-card rounded-[3rem] p-2 flex items-center gap-2 border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.8)] min-w-0 relative">
          <button onClick={startLiveSession} aria-label="Start live session" className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(16,163,127,0.4)] flex-shrink-0"><i className="fa-solid fa-brain-circuit text-lg animate-pulse"></i></button>
          <div className="w-px h-8 bg-white/10 mx-1 flex-shrink-0" aria-hidden="true"></div>
          <input type="file" multiple ref={fileInputRef} className="hidden" onChange={handleFileSelect} aria-label="File attachment input"/>
          <button onClick={() => fileInputRef.current?.click()} className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white/30 hover:text-white hover:bg-white/5 transition-all" title="Attach Files" aria-label="Attach files"><i className="fa-solid fa-paperclip"></i></button>
          <button onClick={() => setUseWebSearch(!useWebSearch)} className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all ${useWebSearch ? 'text-blue-400 bg-blue-500/10' : 'text-white/30 hover:text-white hover:bg-white/5'}`} title="Search Grounding" aria-pressed={useWebSearch} aria-label="Toggle web search grounding"><i className="fa-solid fa-globe"></i></button>
          <button onClick={() => setInputMode(p => p === 'text' ? 'voice' : 'text')} className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all ${inputMode === 'voice' ? 'text-emerald-400 bg-emerald-500/10' : 'text-white/30 hover:text-white hover:bg-white/5'}`} title={inputMode === 'text' ? 'Enable Voice Input' : 'Enable Text Input'} aria-label={`Switch to ${inputMode === 'text' ? 'voice' : 'text'} input`}><i className={`fa-solid ${inputMode === 'text' ? 'fa-microphone-lines' : 'fa-keyboard'}`}></i></button>
          <button onClick={handleVoiceRecording} className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all ${isRecording ? 'text-rose-500 bg-rose-500/10' : 'text-white/30 hover:text-white hover:bg-white/5'}`} title="Push-to-Talk" aria-label={isRecording ? "Stop recording" : "Start push to talk"}><i className={`fa-solid ${isRecording ? 'fa-stop animate-pulse' : 'fa-microphone'}`}></i></button>
          
          {inputMode === 'text' ? (<input id="chat-input" value={input} onChange={(e) => { setInput(e.target.value); resetIdleTimer(); }} onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); else resetIdleTimer(); }} placeholder={"Message Mikasa..."} className="flex-1 min-w-0 bg-transparent border-none outline-none py-2 px-3 text-white placeholder-white/20 outfit font-medium text-sm" aria-label="Chat input"/>) : (<div className="flex-1 min-w-0 py-2 px-3 text-white/80 outfit font-medium text-sm italic animate-pulse" aria-label="Voice input transcript">{continuousTranscript || "Listening..."}</div>)}
          {inputMode === 'text' && (<button onClick={() => handleSend()} className="flex-shrink-0 w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-xl font-black" aria-label="Send message"><i className="fa-solid fa-arrow-up text-lg"></i></button>)}
        </div>
      </div>
      )}
    </div>
  );
};

export default ChatInterface;