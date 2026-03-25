
export type AppView = 'command' | 'image' | 'video' | 'camera' | 'settings' | 'voice';

export interface Attachment {
  id: string;
  file: File;
  type: 'image' | 'pdf' | 'text' | 'audio';
  previewUrl?: string;
  content?: string; // For text/code files
  base64?: string;  // For images/PDFs
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  groundingUrls?: { title: string; uri: string }[];
  isLive?: boolean;
  imageUrl?: string;
  attachments?: Attachment[];
  isProactive?: boolean;
}

export interface HistoryState {
  past: ChatMessage[][];
  present: ChatMessage[];
  future: ChatMessage[][];
}

export interface IntentProposal {
  id: string;
  label: string;
  confidence: number;
  actionType: 'image_gen' | 'web_search' | 'video_forge' | 'chat_deepen' | 'system_cmd';
  context: string;
}

export type MikasaMood = 
  | 'Neutral' 
  | 'Playful' 
  | 'Soft' 
  | 'Annoyed' 
  | 'Roothna'
  | 'Professional' 
  | 'Helpful' 
  | 'Caring' 
  | 'Sleepy' 
  | 'Excited' 
  | 'Formal' 
  | 'Angry' 
  | 'Friendly';

export interface PersonalityState {
  mood: MikasaMood;
  relationshipLevel: number;
  points: number;
  internalMonologue: string;
  lastInteractionMood: string;
  memoryCount: number;
  isAutoMode: boolean;
}

export interface GeneratedImage {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
}

// Updated BondTier type to match new relationship levels
export type BondTier = 'Formal' | 'Comfortable' | 'Friendly' | 'Close' | 'Attached';

export interface AttachmentState {
  // Updated tier to use BondTier
  tier: BondTier;
  trustScore: number; 
  affection: number;
  irritation: number;
  longing: number;
  sharedMilestones: string[];
}

// Added missing MemoryEntry interface
export interface MemoryEntry {
  id: string;
  fact: string;
  category: 'user_info' | 'preference' | 'experience' | 'milestone';
  timestamp: number;
}