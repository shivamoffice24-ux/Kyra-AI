
import { MemoryEntry } from '../types';

const STORAGE_KEYS = {
  LONG_TERM: 'mikasa_long_term_memory',
  INTERACTIONS: 'kaira_memory',
  USER_PROFILE: 'mikasa_user_profile'
};

export const MikasaMemoryDB = {
  // --- FACTS / LONG TERM MEMORY ---
  
  getFacts: (): MemoryEntry[] => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.LONG_TERM);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("MemoryDB Read Error", e);
      return [];
    }
  },

  addFact: (entry: MemoryEntry): boolean => {
    const facts = MikasaMemoryDB.getFacts();
    // Duplicate check
    const exists = facts.some(f => 
      f.fact.toLowerCase().trim() === entry.fact.toLowerCase().trim() && 
      f.category === entry.category
    );
    
    if (exists) return false;

    facts.push(entry);
    localStorage.setItem(STORAGE_KEYS.LONG_TERM, JSON.stringify(facts));
    return true;
  },

  deleteFact: (id: string) => {
    const facts = MikasaMemoryDB.getFacts().filter(f => f.id !== id);
    localStorage.setItem(STORAGE_KEYS.LONG_TERM, JSON.stringify(facts));
  },

  // --- INTERACTION LOGS ---

  logInteraction: (log: any) => {
    try {
      const logs = JSON.parse(localStorage.getItem(STORAGE_KEYS.INTERACTIONS) || '[]');
      logs.push({ ...log, timestamp: Date.now() });
      
      // Prune old logs if > 500 to prevent localStorage quota issues
      if (logs.length > 500) {
        logs.splice(0, logs.length - 500);
      }
      
      localStorage.setItem(STORAGE_KEYS.INTERACTIONS, JSON.stringify(logs));
    } catch (e) {
      console.warn("MemoryDB Log Error", e);
    }
  },

  getRecentInteractions: (limit = 10) => {
    try {
      const logs = JSON.parse(localStorage.getItem(STORAGE_KEYS.INTERACTIONS) || '[]');
      return logs.slice(-limit);
    } catch {
      return [];
    }
  },

  // --- UTILS ---
  clearAll: () => {
    localStorage.removeItem(STORAGE_KEYS.LONG_TERM);
    localStorage.removeItem(STORAGE_KEYS.INTERACTIONS);
  }
};
