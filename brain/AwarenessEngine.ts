
/**
 * AwarenessEngine manages Mikasa's perception of the physical and digital world.
 * It tracks time, location, environment, and ongoing task states.
 */

export interface EnvironmentalContext {
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  currentTime: string;
  location?: {
    city?: string;
    latitude: number;
    longitude: number;
  };
  activeTasks: string[];
  sessionStartTime: number;
}

class AwarenessEngine {
  private context: EnvironmentalContext = {
    timeOfDay: 'morning',
    currentTime: new Date().toLocaleTimeString(),
    activeTasks: [],
    sessionStartTime: Date.now(),
  };

  private listeners: ((ctx: EnvironmentalContext) => void)[] = [];

  constructor() {
    this.updateTemporalContext();
    setInterval(() => this.updateTemporalContext(), 60000); // Update every minute
    this.refreshLocation();
  }

  private updateTemporalContext() {
    const now = new Date();
    const hours = now.getHours();
    
    let timeOfDay: EnvironmentalContext['timeOfDay'] = 'night';
    if (hours >= 5 && hours < 12) timeOfDay = 'morning';
    else if (hours >= 12 && hours < 17) timeOfDay = 'afternoon';
    else if (hours >= 17 && hours < 21) timeOfDay = 'evening';

    this.context = {
      ...this.context,
      timeOfDay,
      currentTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    this.notify();
  }

  public async refreshLocation() {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          this.context.location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          
          // Optional: Reverse geocode if needed using a simple fetch or just store coordinates
          this.notify();
        },
        (error) => console.warn("AwarenessEngine: Location access denied.", error),
        { timeout: 10000 }
      );
    }
  }

  public addTask(taskName: string) {
    if (!this.context.activeTasks.includes(taskName)) {
      this.context.activeTasks.push(taskName);
      this.notify();
    }
  }

  public removeTask(taskName: string) {
    this.context.activeTasks = this.context.activeTasks.filter(t => t !== taskName);
    this.notify();
  }

  public subscribe(listener: (ctx: EnvironmentalContext) => void) {
    this.listeners.push(listener);
    listener(this.context);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l({ ...this.context }));
  }

  /**
   * Generates a context block for the LLM system prompt.
   */
  public getWorldStatePrompt(): string {
    const { timeOfDay, currentTime, location, activeTasks } = this.context;
    let locationStr = location ? `Coordinates: ${location.latitude}, ${location.longitude}` : "Location Unknown";
    let tasksStr = activeTasks.length > 0 ? `Active Background Tasks: ${activeTasks.join(', ')}` : "No active background tasks.";
    
    return `
      [ENVIRONMENTAL AWARENESS]
      Current Time: ${currentTime} (${timeOfDay}).
      User Location: ${locationStr}.
      System Status: ${tasksStr}.
      Session Duration: ${Math.floor((Date.now() - this.context.sessionStartTime) / 60000)} minutes.
      Advice: Adjust your tone based on the time of day. If it's night, be more soothing and quiet.
    `;
  }

  public getContext() {
    return { ...this.context };
  }
}

export const MikasaAwareness = new AwarenessEngine();
