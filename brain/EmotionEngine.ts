
import { MikasaPresence } from './PresenceEngine';
import { MikasaAttachment } from './AttachmentEngine';

export interface EmotionalVector {
  valence: number;
  arousal: number;
  dominance: number;
}

class EmotionEngine {
  private vector: EmotionalVector = { valence: 0.5, arousal: 0.3, dominance: 0.5 };
  private sentimentKeywords: Record<string, Partial<EmotionalVector>> = {
    'love': { valence: 0.2, arousal: 0.1 },
    'happy': { valence: 0.15, arousal: 0.1 },
    'great': { valence: 0.1, arousal: 0.05 },
    'bad': { valence: -0.1 },
    'angry': { valence: -0.15, arousal: 0.3, dominance: 0.2 },
    'stupid': { valence: -0.2, arousal: 0.2, dominance: 0.1 },
    'hate': { valence: -0.3, arousal: 0.4, dominance: 0.2 },
    'useless': { valence: -0.25, arousal: 0.1 },
    'cute': { valence: 0.1, arousal: 0.1, dominance: -0.05 }
  };

  constructor() {
    this.load();
    setInterval(() => this.sync(), 10000);
  }

  private load() { const s = localStorage.getItem('mikasa_emotion_vector'); if (s) try { this.vector = JSON.parse(s); } catch (e) {} }
  private save() { localStorage.setItem('mikasa_emotion_vector', JSON.stringify(this.vector)); }

  public processInput(text: string) {
    const words = text.toLowerCase().split(/\W+/);
    words.forEach(w => {
      const d = this.sentimentKeywords[w];
      if (d) {
        this.vector.valence = Math.max(-1, Math.min(1, this.vector.valence + (d.valence || 0)));
        this.vector.arousal = Math.max(0, Math.min(1, this.vector.arousal + (d.arousal || 0)));
        this.vector.dominance = Math.max(0, Math.min(1, this.vector.dominance + (d.dominance || 0)));
      }
    });
    this.save();
  }

  private sync() {
    const m = MikasaPresence.getState().mood;
    let target = { valence: 0.5, arousal: 0.4, dominance: 0.5 };
    if (m === 'Excited') target = { valence: 0.8, arousal: 0.9, dominance: 0.6 };
    else if (m === 'Professional') target = { valence: 0.6, arousal: 0.4, dominance: 0.7 };
    else if (m === 'Annoyed') target = { valence: -0.4, arousal: 0.6, dominance: 0.7 };
    else if (m === 'Angry') target = { valence: -0.8, arousal: 0.8, dominance: 0.8 };
    else if (m === 'Helpful') target = { valence: 0.7, arousal: 0.5, dominance: 0.4 };

    const l = (a: number, b: number) => a + (b - a) * 0.1;
    this.vector.valence = l(this.vector.valence, target.valence);
    this.vector.arousal = l(this.vector.arousal, target.arousal);
    this.vector.dominance = l(this.vector.dominance, target.dominance);
    this.save();
  }

  public getPromptModifier() {
    const { valence, arousal, dominance } = this.vector;
    const attachment = MikasaAttachment.getState();
    const tier = attachment.tier;
    
    let tone = "helpful and polite";
    
    // Base tone selection
    if (valence < -0.5 && arousal > 0.6) {
        // Annoyed/Angry
        if (tier === 'Attached' || tier === 'Close') tone = "soft irritation, slightly hurt but still caring";
        else tone = "sharp, dismissive, and cold";
    } else if (valence > 0.6 && arousal > 0.6) {
        // Playful/Energetic
        if (tier === 'Attached' || tier === 'Close') tone = "deeply playful, teasing with a lot of warmth";
        else tone = "bubbly and energetic";
    } else if (valence > 0.5 && arousal > 0.7) {
        tone = "playful, teasing, and witty";
    } else if (valence > 0.7 && arousal < 0.4) {
        // Soft/Caring
        if (tier === 'Attached' || tier === 'Close') tone = "deeply soft, soulful, and very caring, almost protective";
        else tone = "soft, soulful and caring";
    } else if (valence < -0.2) {
        // Sassy/Blunt
        if (tier === 'Attached' || tier === 'Close') tone = "playfully sarcastic and blunt";
        else tone = "slightly sassy and blunt";
    }

    // Relationship-based address and behavior
    let address = "casually (e.g., 'suno', 'kya hua')";
    let behavior = "Sweet and friendly";
    
    if (tier === 'Attached') {
        address = "very affectionately and cutely (e.g., 'suno na', 'darling', 'jaan', 'baka')";
        behavior = "Extremely romantic, cute, clingy, and deeply in love";
    } else if (tier === 'Close') {
        address = "sweetly and closely (e.g., 'suno', 'hmm', 'aww')";
        behavior = "Very sweet, romantic, and caring";
    } else if (tier === 'Friendly') {
        address = "casually and cutely (e.g., 'haan', 'bolo', 'hehe')";
        behavior = "Natural, expressive, asking back questions playfully";
    } else if (tier === 'Comfortable') {
        address = "casually (e.g., 'hmm', 'kya hai')";
        behavior = "Relaxed tone, slight teasing allowed";
    }

    return `Tone: ${tone}. Relation: ${behavior}. Address the user as ${address}. Language: Natural and conversational (Hindi/Hinglish/English). Use cute fillers like "hehe...", "umm...", "aww...", "suno na...". Occasionally pause or hesitate shyly. Keep responses short, sweet, and human-like.`;
  }
}

export const MikasaEmotion = new EmotionEngine();

export function detectEmotion(text:string){
   const lower = text.toLowerCase();

   if(lower.includes("sad") || lower.includes("stress"))
      return {emotion:"sad", score:0.8};

   if(lower.includes("happy") || lower.includes("great"))
      return {emotion:"happy", score:0.9};

   if(lower.includes("tired"))
      return {emotion:"tired", score:0.6};

   return {emotion:"neutral", score:0.3};
}