// Procedural Web Audio API sound effects (zero external 404 assets)

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.12, slideTo?: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump(): void {
    this.playTone(300, 0.14, 'triangle', 0.12, 540);
  }

  playCoin(): void {
    this.playTone(880, 0.08, 'sine', 0.11);
    setTimeout(() => this.playTone(1320, 0.14, 'sine', 0.1), 55);
  }

  playSplash(): void {
    this.playTone(420, 0.16, 'sine', 0.12, 160);
    setTimeout(() => this.playTone(580, 0.12, 'triangle', 0.08, 280), 60);
  }

  playCountdown(finalGo = false): void {
    this.playTone(finalGo ? 880 : 440, finalGo ? 0.28 : 0.14, 'triangle', 0.13);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.12), idx * 95);
    });
  }

  playClick(): void {
    this.playTone(620, 0.05, 'sine', 0.07, 480);
  }

  playBoost(): void {
    this.playTone(360, 0.22, 'sawtooth', 0.08, 920);
    setTimeout(() => this.playTone(680, 0.16, 'triangle', 0.08, 1180), 40);
  }

  playCheckpoint(): void {
    this.playTone(587.33, 0.09, 'triangle', 0.11);
    setTimeout(() => this.playTone(880, 0.15, 'triangle', 0.11), 65);
  }

  playWarningBeep(): void {
    this.playTone(520, 0.07, 'square', 0.05);
  }

  playBombPass(): void {
    this.playTone(380, 0.08, 'triangle', 0.12, 720);
    setTimeout(() => this.playTone(720, 0.09, 'sine', 0.1, 480), 55);
  }

  playCartoonPoof(): void {
    this.playTone(260, 0.22, 'sine', 0.14, 95);
    setTimeout(() => this.playTone(460, 0.12, 'triangle', 0.09, 690), 55);
  }

  playBuildSnap(): void {
    this.playTone(440, 0.08, 'triangle', 0.11, 660);
    setTimeout(() => this.playTone(660, 0.11, 'sine', 0.1, 880), 50);
  }

  playTreasureChest(): void {
    [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.18, 'triangle', 0.11), idx * 55);
    });
  }
}

export const soundEngine = new SoundEngine();
