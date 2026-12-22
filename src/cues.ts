let audio: AudioContext | undefined;
export function enableCue() {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
  } catch {
    /* Silent mode */
  }
}
export function chime() {
  if (!audio || audio.state !== "running") return;
  const context = audio;
  for (const [i, hz] of [523, 784].entries()) {
    const at = context.currentTime + i * 0.18;
    const tone = context.createOscillator(),
      level = context.createGain();
    tone.frequency.value = hz;
    level.gain.setValueAtTime(0.001, at);
    level.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
    level.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
    tone.connect(level).connect(context.destination);
    tone.start(at);
    tone.stop(at + 0.41);
  }
}
