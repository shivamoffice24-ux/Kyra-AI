
import { IntentProposal } from '../types';

class PredictiveIntentEngine {
  private history: string[] = [];
  private currentProposals: IntentProposal[] = [];
  private listeners: ((proposals: IntentProposal[]) => void)[] = [];
  private isAnalyzing = false;
  private messageCount = 0;

  constructor() {
    // Initial check
  }

  public subscribe(listener: (proposals: IntentProposal[]) => void) {
    this.listeners.push(listener);
    listener(this.currentProposals);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l([...this.currentProposals]));
  }

  /**
   * Updates the engine with a new message and triggers a re-evaluation of intent.
   */
  public async addInteraction(text: string, role: 'user' | 'assistant') {
    this.history.push(`${role === 'user' ? 'User' : 'Mikasa'}: ${text}`);
    if (this.history.length > 10) this.history.shift();

    // Only run fast rule-based logic
    this.runRuleBasedAnalysis();
  }

  private async analyzeIntents() {
    console.warn('Predictive intent analysis disabled: Gemini API key removed.');
    this.runRuleBasedAnalysis();
  }

  private runRuleBasedAnalysis() {
    const lastMsg = this.history[this.history.length - 1]?.toLowerCase() || "";
    const proposals: IntentProposal[] = [];

    if (lastMsg.includes("imagine") || lastMsg.includes("draw") || lastMsg.includes("show me")) {
      proposals.push({
        id: 'fallback-1',
        label: 'Create Visual Concept',
        confidence: 0.8,
        actionType: 'image_gen',
        context: 'User mentioned visualization'
      });
    }

    if (lastMsg.includes("who") || lastMsg.includes("what is") || lastMsg.includes("news")) {
      proposals.push({
        id: 'fallback-2',
        label: 'Search Latest News',
        confidence: 0.7,
        actionType: 'web_search',
        context: 'Informational query detected'
      });
    }

    this.currentProposals = proposals;
    this.notify();
  }

  public getProposals() {
    return this.currentProposals;
  }

  public getIntentPrompt(): string {
    if (this.currentProposals.length === 0) return "";
    const intents = this.currentProposals
      .filter(p => p.confidence > 0.5)
      .map(p => `- ${p.label} (${p.context})`)
      .join('\n');
    
    return `
      [PREDICTIVE INTENT]
      Based on history, the user might be looking for:
      ${intents}
      Pro-actively offer these capabilities if they align with the flow.
    `;
  }
}

export const MikasaIntent = new PredictiveIntentEngine();
