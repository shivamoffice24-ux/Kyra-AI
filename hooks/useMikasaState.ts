
import { useState, useEffect, useCallback } from 'react';
import { PersonalityState, IntentProposal, AttachmentState } from '../types';
import { MikasaPresence, ObservationData } from '../brain/PresenceEngine';
import { MikasaEmotion } from '../brain/EmotionEngine';
import { MikasaAwareness, EnvironmentalContext } from '../brain/AwarenessEngine';
import { MikasaIntent } from '../brain/PredictiveIntentEngine';
import { MikasaVision, VisualObservation } from '../brain/VisionEngine';
import { MikasaBehavior, BehavioralDirective } from '../brain/BehaviorEngine';
import { MikasaAttachment } from '../brain/AttachmentEngine';
import { MemoryService } from '../brain/memory';
import { MikasaVoice } from '../brain/voiceModels';

export const useMikasaState = () => {
  const [personality, setPersonality] = useState<PersonalityState>(MikasaPresence.getState());
  const [awareness, setAwareness] = useState<EnvironmentalContext>(MikasaAwareness.getContext());
  const [intents, setIntents] = useState<IntentProposal[]>(MikasaIntent.getProposals());
  const [visualObservations, setVisualObservations] = useState<VisualObservation[]>(MikasaVision.getRecentObservations());
  const [behavioralDirective, setBehavioralDirective] = useState<BehavioralDirective>(MikasaBehavior.getDirective());
  const [attachment, setAttachment] = useState<AttachmentState>(MikasaAttachment.getState());
  const [voiceModel, setVoiceModel] = useState<MikasaVoice>(() => {
    try {
      return (localStorage.getItem('mikasa_voice_model') as MikasaVoice) || 'Kore';
    } catch {
      return 'Kore';
    }
  });
  const [isWakeWordEnabled, setIsWakeWordEnabled] = useState(() => {
    try {
      return localStorage.getItem('mikasa_wake_word_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [isProactiveModeEnabled, setIsProactiveModeEnabled] = useState(() => {
    try {
      // Default to true if not set
      return localStorage.getItem('mikasa_proactive_mode_enabled') !== 'false';
    } catch {
      return true;
    }
  });


  useEffect(() => {
    const unsubscribePresence = MikasaPresence.subscribe(setPersonality);
    const unsubscribeAwareness = MikasaAwareness.subscribe(setAwareness);
    const unsubscribeIntent = MikasaIntent.subscribe(setIntents);
    const unsubscribeVision = MikasaVision.subscribe(setVisualObservations);
    const unsubscribeBehavior = MikasaBehavior.subscribe(setBehavioralDirective);
    const unsubscribeAttachment = MikasaAttachment.subscribe(setAttachment);

    return () => {
      unsubscribePresence();
      unsubscribeAwareness();
      unsubscribeIntent();
      unsubscribeVision();
      unsubscribeBehavior();
      unsubscribeAttachment();
    };
  }, []);
  
  // Persist settings to localStorage
  useEffect(() => {
    localStorage.setItem('mikasa_wake_word_enabled', String(isWakeWordEnabled));
  }, [isWakeWordEnabled]);

  useEffect(() => {
    localStorage.setItem('mikasa_voice_model', voiceModel);
  }, [voiceModel]);

  useEffect(() => {
    localStorage.setItem('mikasa_proactive_mode_enabled', String(isProactiveModeEnabled));
  }, [isProactiveModeEnabled]);

  const observe = useCallback((data: Partial<ObservationData>) => {
    MikasaPresence.observe(data);
  }, []);

  const recordVision = useCallback((summary: string, tags?: string[]) => {
    MikasaVision.recordObservation(summary, tags);
  }, []);

  const processText = useCallback((text: string, role: 'user' | 'assistant' = 'user') => {
    if (role === 'user') {
      MikasaEmotion.processInput(text);
      if (text.length > 50) MikasaAttachment.adjustTrust(0.5);
      MemoryService.absorbInteraction(text, role);
    }
    MikasaIntent.addInteraction(text, role);
  }, []);
  
  const reportError = useCallback(() => {
    MikasaAttachment.registerNegativeInteraction();
  }, []);

  const getPersonalityPrompt = useCallback(() => {
    return `
      ${MikasaEmotion.getPromptModifier()}
      ${MemoryService.getFormattedContext()} 
      ${MikasaAwareness.getWorldStatePrompt()}
      ${MikasaIntent.getIntentPrompt()}
      ${MikasaVision.getVisualContextPrompt()}
      ${MikasaBehavior.getBehaviorPrompt()}
    `.trim();
  }, []);

  const trackTask = useCallback((name: string, active: boolean) => {
    if (active) MikasaAwareness.addTask(name);
    else {
      MikasaAwareness.removeTask(name);
      MikasaAttachment.adjustTrust(1);
    }
  }, []);

  return {
    state: personality, 
    personality,
    awareness,
    intents,
    visualObservations,
    behavioralDirective,
    attachment,
    observe,
    recordVision,
    processText,
    getPersonalityPrompt,
    trackTask,
    voiceModel,
    setVoiceModel,
    reportError,
    isWakeWordEnabled,
    setIsWakeWordEnabled,
    isProactiveModeEnabled,
    setIsProactiveModeEnabled
  };
};