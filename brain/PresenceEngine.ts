
import { MikasaMood, PersonalityState } from '../types';
import { MikasaAttachment } from './AttachmentEngine';

export interface ObservationData {
  audioLevel: number;
  hasVision: boolean;
  visionSummary?: string;
  lastUserInteraction: number;
}

class PresenceEngine {
  private state: PersonalityState = {
    mood: 'Neutral',
    relationshipLevel: 1,
    points: 10,
    internalMonologue: 'Neural connection standby...',
    lastInteractionMood: 'Neutral',
    memoryCount: 0,
    isAutoMode: true,
  };

  private lastObservation: ObservationData = {
    audioLevel: 0,
    hasVision: false,
    lastUserInteraction: Date.now(),
  };

  private listeners: ((state: PersonalityState) => void)[] = [];

  constructor() {
    this.loadState();
    setInterval(() => this.processSubconscious(), 5000);
  }

  private loadState() {
    const saved = localStorage.getItem('mikasa_presence_state');
    if (saved) try { this.state = JSON.parse(saved); } catch (e) {}
  }

  private saveState() {
    localStorage.setItem('mikasa_presence_state', JSON.stringify(this.state));
    this.notifyListeners();
  }

  public subscribe(listener: (state: PersonalityState) => void) {
    this.listeners.push(listener);
    listener(this.state);
    return () => { this.listeners = this.listeners.filter(l => l !== listener); };
  }

  private notifyListeners() {
    this.listeners.forEach(l => l(this.state));
  }

  public setMood(mood: MikasaMood) {
    if (this.state.mood !== mood) {
      this.state.mood = mood;
      this.saveState();
    }
  }

  public observe(data: Partial<ObservationData>) {
    this.lastObservation = { ...this.lastObservation, ...data };
    if (data.lastUserInteraction) this.evolveMood('interaction');
  }

  private processSubconscious() {
    if (!this.state.isAutoMode) return;
    const idleTime = Date.now() - this.lastObservation.lastUserInteraction;
    
    if (idleTime > 120000 && idleTime < 126000) MikasaAttachment.registerIgnored();

    if (idleTime > 60000 && this.state.mood !== 'Sleepy') {
      this.updateMonologue("System idle... monitoring background processes.");
    }

    if (idleTime > 300000) this.evolveMood('idle');
  }

  private updateMonologue(thought: string) {
    if (this.state.internalMonologue !== thought) {
      this.state.internalMonologue = thought;
      this.saveState();
    }
  }

  private evolveMood(event: 'interaction' | 'idle') {
    let newMood: MikasaMood = this.state.mood;
    const attachment = MikasaAttachment.getState();
    
    if (event === 'interaction') {
      if (['Sleepy', 'Annoyed', 'Roothna'].includes(this.state.mood)) {
          newMood = 'Neutral';
      }
      this.state.points = Math.min(100, this.state.points + 1);
    } else if (event === 'idle') {
      if (attachment.affection > 70) newMood = 'Soft';
      else newMood = 'Sleepy';
    }

    if (newMood !== this.state.mood) {
      this.state.mood = newMood;
      this.saveState();
    }
  }

  public getState() { return this.state; }
}

export const MikasaPresence = new PresenceEngine();
