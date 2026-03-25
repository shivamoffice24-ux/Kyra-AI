
import { MemoryEntry } from '../types';
import { detectEmotion } from './EmotionEngine';
import { MikasaMemoryDB } from './mikasaMemoryDB';

// Concurrency lock
let isAbsorbing = false;
let messageCount = 0;

export const MemoryService = {
  getMemories: (): MemoryEntry[] => {
    return MikasaMemoryDB.getFacts();
  },

  saveMemory: (fact: string, category: MemoryEntry['category'] = 'user_info'): MemoryEntry => {
    const newEntry: MemoryEntry = {
      id: Math.random().toString(36).substr(2, 9),
      fact: fact.trim(),
      category,
      timestamp: Date.now()
    };
    
    MikasaMemoryDB.addFact(newEntry);
    return newEntry;
  },

  /**
   * THE HIPPOCAMPUS
   * Uses a lightweight AI call to extract permanent facts from conversation.
   * This runs in the background to minimize latency.
   */
  absorbInteraction: async (text: string, role: 'user' | 'assistant') => {
    // Only analyze user input for facts about the user to build a profile
    // We ignore very short messages like "Hi" or "Ok"
    if (role !== 'user' || text.length < 8) return;
    
    messageCount++;
    // Only run on every 15th message and if not already processing to reduce load and API calls
    if (isAbsorbing || messageCount % 15 !== 0) return;
    isAbsorbing = true;

    try {
      console.warn('Memory absorption disabled: Gemini API key removed.');
    } catch (e: any) {
      console.error("Memory Absorption Error:", e);
    } finally {
      isAbsorbing = false;
    }
  },

  getFormattedContext: (): string => {
    const memories = MemoryService.getMemories();
    if (memories.length === 0) return "";
    
    const categories: Record<string, string[]> = {};
    memories.forEach(m => {
      if (!categories[m.category]) categories[m.category] = [];
      categories[m.category].push(m.fact);
    });

    return `[USER LONG-TERM MEMORY]\n` + Object.entries(categories)
      .map(([cat, facts]) => `* ${cat.toUpperCase()}: ${facts.join(', ')}`)
      .join('\n');
  },

  clearMemories: () => {
    MikasaMemoryDB.clearAll();
  }
};

// --- Full Interaction Logging System ---

export function saveMemory(role:string, text:string, mode:string){
   const emotionData = detectEmotion(text);
   MikasaMemoryDB.logInteraction({
      role,
      text,
      mode,
      emotion: emotionData.emotion,
      emotionScore: emotionData.score
   });
}