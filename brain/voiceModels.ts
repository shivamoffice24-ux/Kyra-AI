
export type MikasaVoice =
  | "Kore"
  | "Puck"
  | "Charon"
  | "Zephyr"
  | "Fenrir";

export const VoiceModels: Record<MikasaVoice, { voiceName: MikasaVoice, personality: string }> = {
  Kore: { voiceName: "Kore", personality: "Warm, empathetic (Female)" },
  Puck: { voiceName: "Puck", personality: "Playful, bright (Female)" },
  Charon: { voiceName: "Charon", personality: "Deep, authoritative (Male)" },
  Zephyr: { voiceName: "Zephyr", personality: "Calm, gentle (Male)" },
  Fenrir: { voiceName: "Fenrir", personality: "Strong, resonant (Male)" }
};
