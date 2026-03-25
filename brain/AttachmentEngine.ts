
import { AttachmentState, BondTier } from '../types';
import { MikasaPresence } from './PresenceEngine';

class AttachmentEngine {
  private state: AttachmentState = { tier: 'Formal', trustScore: 10, affection: 10, irritation: 0, longing: 0, sharedMilestones: [] };
  private listeners: ((s: AttachmentState) => void)[] = [];

  constructor() {
    this.load();
    setInterval(() => this.drift(), 30000);
  }

  private load() { const s = localStorage.getItem('mikasa_attachment'); if (s) try { this.state = JSON.parse(s); } catch (e) {} }
  private save() { localStorage.setItem('mikasa_attachment', JSON.stringify(this.state)); this.notify(); }
  private notify() { this.listeners.forEach(l => l({ ...this.state })); }

  public subscribe(l: (s: AttachmentState) => void) { 
    this.listeners.push(l); 
    l(this.state); 
    return () => {
      this.listeners = this.listeners.filter(li => li !== l);
    };
  }

  public registerPositiveInteraction() {
    this.state.trustScore = Math.min(100, this.state.trustScore + 1);
    this.state.affection = Math.min(100, this.state.affection + 1.5);
    this.state.irritation = Math.max(0, this.state.irritation - 5);
    this.state.longing = Math.max(0, this.state.longing - 10);
    
    // Mood shift on positive interaction based on relationship level
    if (this.state.irritation > 30) {
        MikasaPresence.setMood('Neutral'); // Soften from being Annoyed
    } else if (this.state.tier === 'Attached' || this.state.tier === 'Close') {
        MikasaPresence.setMood('Soft');
    } else if (this.state.tier === 'Friendly' || this.state.tier === 'Comfortable') {
        MikasaPresence.setMood('Playful');
    } else {
        MikasaPresence.setMood('Helpful');
    }

    this.evolve(); this.save();
  }
  
  public registerNegativeInteraction() {
    this.state.trustScore = Math.max(0, this.state.trustScore - 2);
    this.state.affection = Math.max(0, this.state.affection - 3);
    this.state.irritation = Math.min(100, this.state.irritation + 15);
    
    if (this.state.irritation > 60) {
        MikasaPresence.setMood('Roothna');
    } else if (this.state.irritation > 30) {
        MikasaPresence.setMood('Annoyed');
    }
    this.save();
  }

  public adjustTrust(amount: number) {
    this.state.trustScore = Math.max(0, Math.min(100, this.state.trustScore + amount));
    this.evolve();
    this.save();
  }

  public registerIgnored() { 
    this.state.irritation = Math.min(100, this.state.irritation + 2); 
    this.state.longing = Math.min(100, this.state.longing + 5); 
    this.save(); 
  }

  private drift() {
    this.state.irritation = Math.max(0, this.state.irritation - 0.3);
    this.state.longing = Math.min(100, this.state.longing + 0.5);

    if (this.state.irritation > 40) {
        MikasaPresence.setMood('Annoyed');
    } else if (this.state.longing > 50 && this.state.affection > 60) {
        MikasaPresence.setMood('Soft');
    }
    this.notify();
  }

  private evolve() {
    const score = (this.state.trustScore + this.state.affection) / 2;
    
    if (score > 90) this.state.tier = 'Attached';
    else if (score > 70) this.state.tier = 'Close';
    else if (score > 45) this.state.tier = 'Friendly';
    else if (score > 20) this.state.tier = 'Comfortable';
    else this.state.tier = 'Formal';
  }

  public getAttachmentPrompt() {
    const levelMap: Record<BondTier, string> = {
      'Formal': 'Level 1: Formal. Respectful, slightly distant. Address casually but politely.',
      'Comfortable': 'Level 2: Comfortable. Relaxed tone, slight teasing allowed. Address casually (e.g., "suno").',
      'Friendly': 'Level 3: Friendly. Natural, expressive, asks back questions. Address casually (e.g., "suno", "yaar").',
      'Close': 'Level 4: Close. Softer, more personal tone, emotional connection. Address affectionately.',
      'Attached': 'Level 5: Attached. Human-like bond, concern, slight possessiveness. Address affectionately or playfully.'
    };
    return `Relationship Level: ${levelMap[this.state.tier]}`;
  }
  public getState() { return this.state; }
}

export const MikasaAttachment = new AttachmentEngine();