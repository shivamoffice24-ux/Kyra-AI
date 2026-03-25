
export interface VisualObservation {
  summary: string;
  tags: string[];
  timestamp: number;
}

class VisionEngine {
  private observations: VisualObservation[] = [];
  private listeners: ((observations: VisualObservation[]) => void)[] = [];

  public subscribe(listener: (observations: VisualObservation[]) => void) {
    this.listeners.push(listener);
    listener(this.observations);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l([...this.observations]));
  }

  public recordObservation(summary: string, tags: string[] = []) {
    const observation: VisualObservation = { summary, tags, timestamp: Date.now() };
    this.observations = [observation, ...this.observations].slice(0, 10);
    this.notify();
  }

  public getRecentObservations() {
    return this.observations;
  }

  public getVisualContextPrompt(): string {
    if (this.observations.length === 0) return "";
    const context = this.observations
      .map(o => `- [${new Date(o.timestamp).toLocaleTimeString()}]: ${o.summary}`)
      .join('\n');
    return `[VISUAL MEMORY]\nRecent observations:\n${context}`;
  }

  public async analyzeUserEmotion(imageBase64: string): Promise<{ emotion: string; reaction: string | null } | null> {
    console.warn('Vision analysis disabled: Gemini API key removed.');
    return null;
  }
}

export const MikasaVision = new VisionEngine();

export const analyzeScreen = async (imageBase64: string) => {
    console.warn('Screen analysis disabled: Gemini API key removed.');
    return "Visual processing offline.";
};
