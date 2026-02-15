
export type AppView = 'command' | 'image' | 'video';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  groundingUrls?: { title: string; uri: string }[];
  isLive?: boolean;
  imageUrl?: string;
}

export interface Reminder {
  id: string;
  task: string;
  time: string;
  completed: boolean;
}

export interface BondStatus {
  level: number;
  label: string;
  points: number;
}

export interface PersonalityState {
  mood: 'Joyful' | 'Thoughtful' | 'Protective' | 'Playful' | 'Soulful' | 'Melancholy' | 'Empathetic' | 'Sassy' | 'Vulnerable' | 'Devoted' | 'Angry';
  attachmentLevel: number;
  energyLevel: number; // 0-100: influences response intensity
  curiosity: number; // 0-100: influences question frequency
  traits: string[]; // ['Witty', 'Sensitive', 'Sarcastic', 'Dreamy', etc.]
  userSentiment: 'Happy' | 'Neutral' | 'Sad' | 'Excited' | 'Angry' | 'Bored' | 'Anxious' | 'Affectionate';
  lastReflection: string;
  internalMonologue: string; // Kyra's private thoughts about the user
  sharedMemory: string[];
}

export interface GeneratedImage {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
}

export interface GeneratedVideo {
  id: string;
  url: string;
  prompt: string;
  status: 'pending' | 'completed' | 'failed';
  timestamp: number;
}
