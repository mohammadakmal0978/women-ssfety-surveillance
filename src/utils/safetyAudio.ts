class SafetyAudioEngine {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private sweepTimer: number | null = null;
  private ringTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  startSiren(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.stopSiren();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    this.osc = osc;
    this.gain = gain;

    let high = true;
    this.sweepTimer = window.setInterval(() => {
      if (!this.ctx || !this.osc) return;
      const targetFreq = high ? 1180 : 660;
      this.osc.frequency.exponentialRampToValueAtTime(targetFreq, this.ctx.currentTime + 0.35);
      high = !high;
    }, 420);

    return true;
  }

  stopSiren(): void {
    if (this.sweepTimer !== null) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    if (this.osc) {
      try {
        this.osc.stop();
        this.osc.disconnect();
      } catch {
        // Ignore already stopped oscillator
      }
      this.osc = null;
    }
    if (this.gain) {
      this.gain.disconnect();
      this.gain = null;
    }
  }

  startRingtone(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopRingtone();

    const playBurst = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(480, now + 0.15);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    };

    playBurst();
    this.ringTimer = window.setInterval(playBurst, 1400);
  }

  stopRingtone(): void {
    if (this.ringTimer !== null) {
      clearInterval(this.ringTimer);
      this.ringTimer = null;
    }
  }
}

export const safetyAudio = new SafetyAudioEngine();
