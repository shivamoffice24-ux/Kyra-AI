
import { MemoryEntry } from './types';

const MEMORY_KEY = 'mikasa_long_term_memory';

export const MemoryService = {
  getMemories: (): MemoryEntry[] => {
    const data = localStorage.getItem(MEMORY_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveMemory: (fact: string, category: MemoryEntry['category'] = 'user_info'): MemoryEntry => {
    const memories = MemoryService.getMemories();
    const newEntry: MemoryEntry = {
      id: Math.random().toString(36).substr(2, 9),
      fact,
      category,
      timestamp: Date.now()
    };
    
    // Avoid exact duplicates within the same category
    if (!memories.find(m => m.fact.toLowerCase() === fact.toLowerCase() && m.category === category)) {
      localStorage.setItem(MEMORY_KEY, JSON.stringify([...memories, newEntry]));
    }
    
    return newEntry;
  },

  getFormattedContext: (): string => {
    const memories = MemoryService.getMemories();
    if (memories.length === 0) return "You haven't learned anything specific about them yet.";
    
    const categories: Record<string, string[]> = {};
    memories.forEach(m => {
      if (!categories[m.category]) categories[m.category] = [];
      categories[m.category].push(m.fact);
    });

    return Object.entries(categories)
      .map(([cat, facts]) => `[${cat.toUpperCase()}]:\n${facts.map(f => `- ${f}`).join('\n')}`)
      .join('\n\n');
  },

  clearMemories: () => {
    localStorage.removeItem(MEMORY_KEY);
  }
};
