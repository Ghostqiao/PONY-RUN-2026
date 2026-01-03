/**
 * RETRO AUDIO SYNTHESIZER
 * Uses Web Audio API to generate 8-bit style sound effects
 * without external assets.
 */
import { WinMusicStyle } from './types';

class AudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isMuted: boolean = false;

  constructor() {
    // Browsers handle AudioContext differently, strict type checks skipped for brevity
  }

  // Initialize on first user interaction to bypass browser autoplay policy
  init() {
    if (!this.ctx) {
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      this.ctx = new AudioContextClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.gain.value = 0.3; // Default volume (30%)
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.isMuted ? 0 : 0.3;
    }
    return this.isMuted;
  }

  private createOscillator(type: OscillatorType, freq: number, duration: number, type2?: OscillatorType) {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // SOUND: JUMP (Rising Square Wave)
  playJump() {
    if (!this.ctx || this.isMuted) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(600, this.ctx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  // SOUND: UI CLICK (Short Blip)
  playClick() {
    if (!this.ctx || this.isMuted) return;
    this.createOscillator('triangle', 600, 0.05);
  }

  // SOUND: UI HOVER (Tiny Tick)
  playHover() {
    if (!this.ctx || this.isMuted) return;
    this.createOscillator('sine', 800, 0.02);
  }

  // SOUND: GAME OVER (Descending Sawtooth)
  playGameOver() {
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.5);

    // Wobble effect
    const lfo = this.ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 50;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 500;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start();
    lfo.stop(this.ctx.currentTime + 0.5);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.5);
  }

  // SOUND: WIN (Selected Melody)
  playWin(style: WinMusicStyle = 'FANFARE') {
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    let melody: { freq: number, dur: number, time: number }[] = [];
    let oscType: OscillatorType = 'square';

    switch (style) {
        case '8BIT':
            // Fast Arpeggio (Coin-like but extended)
            oscType = 'square';
            melody = [
                { freq: 523.25, dur: 0.1, time: 0.0 }, // C5
                { freq: 659.25, dur: 0.1, time: 0.08 }, // E5
                { freq: 783.99, dur: 0.1, time: 0.16 }, // G5
                { freq: 1046.50, dur: 0.1, time: 0.24 }, // C6
                { freq: 783.99, dur: 0.1, time: 0.32 }, // G5
                { freq: 1046.50, dur: 0.4, time: 0.40 }, // C6
                { freq: 1318.51, dur: 0.1, time: 0.50 }, // E6
                { freq: 1567.98, dur: 0.6, time: 0.60 }  // G6
            ];
            break;

        case 'ETHEREAL':
            // Slower, Triangle Wave, Dreamy
            oscType = 'triangle';
            melody = [
                { freq: 392.00, dur: 0.3, time: 0.0 }, // G4
                { freq: 587.33, dur: 0.3, time: 0.2 }, // D5
                { freq: 493.88, dur: 0.3, time: 0.4 }, // B4
                { freq: 783.99, dur: 0.4, time: 0.6 }, // G5
                { freq: 987.77, dur: 0.8, time: 0.9 }, // B5
            ];
            break;

        case 'GROOVY':
            // Syncopated Bass-like Sawtooth
            oscType = 'sawtooth';
            melody = [
                { freq: 130.81, dur: 0.2, time: 0.0 }, // C3
                { freq: 130.81, dur: 0.1, time: 0.25 }, // C3
                { freq: 155.56, dur: 0.2, time: 0.4 }, // Eb3
                { freq: 174.61, dur: 0.2, time: 0.65 }, // F3
                { freq: 196.00, dur: 0.4, time: 0.9 }, // G3
                { freq: 261.63, dur: 0.6, time: 1.1 }, // C4
            ];
            break;
        
        case 'HEROIC':
            // Majestic rising intervals (Sawtooth for brass)
            oscType = 'sawtooth';
            melody = [
                { freq: 196.00, dur: 0.15, time: 0.0 }, // G3
                { freq: 196.00, dur: 0.15, time: 0.15 }, // G3
                { freq: 196.00, dur: 0.15, time: 0.30 }, // G3
                { freq: 261.63, dur: 0.4, time: 0.45 }, // C4
                { freq: 392.00, dur: 0.4, time: 0.85 }, // G4
                { freq: 523.25, dur: 0.8, time: 1.25 }  // C5
            ];
            break;

        case 'TECHNO':
            // Fast rhythmic bass sequence
            oscType = 'square';
            const base = 0.11;
            melody = [
                { freq: 130.81, dur: 0.1, time: 0.0 }, // C3
                { freq: 261.63, dur: 0.1, time: base }, // C4
                { freq: 130.81, dur: 0.1, time: base*2 }, // C3
                { freq: 311.13, dur: 0.1, time: base*3 }, // Eb4
                { freq: 130.81, dur: 0.1, time: base*4 }, // C3
                { freq: 392.00, dur: 0.1, time: base*5 }, // G4
                { freq: 130.81, dur: 0.1, time: base*6 }, // C3
                { freq: 523.25, dur: 0.4, time: base*7 }, // C5
            ];
            break;

        case 'CLASSICAL':
            // Ode to Joy snippet
            oscType = 'triangle';
            const t = 0.2;
            melody = [
                { freq: 659.25, dur: t, time: 0.0 }, // E5
                { freq: 659.25, dur: t, time: t },   // E5
                { freq: 698.46, dur: t, time: t*2 }, // F5
                { freq: 783.99, dur: t, time: t*3 }, // G5
                { freq: 783.99, dur: t, time: t*4 }, // G5
                { freq: 698.46, dur: t, time: t*5 }, // F5
                { freq: 659.25, dur: t, time: t*6 }, // E5
                { freq: 587.33, dur: t*2, time: t*7 } // D5
            ];
            break;

        case 'FANFARE':
        default:
            // Classic RPG Fanfare
            oscType = 'square';
            melody = [
                { freq: 392.00, dur: 0.12, time: 0.0 },   // G4
                { freq: 523.25, dur: 0.12, time: 0.12 },  // C5
                { freq: 659.25, dur: 0.12, time: 0.24 },  // E5
                { freq: 783.99, dur: 0.12, time: 0.36 },  // G5
                { freq: 1046.50, dur: 0.4, time: 0.48 },  // C6 (Hold)
                { freq: 783.99, dur: 0.15, time: 0.9 },   // G5 (Short dip)
                { freq: 1046.50, dur: 0.8, time: 1.05 }   // C6 (Final Long)
            ];
            break;
    }

    melody.forEach(({ freq, dur, time }) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        
        osc.type = oscType;
        osc.frequency.value = freq;
        
        // Envelope
        const t = now + time;
        gain.gain.setValueAtTime(0.15, t); 
        // Different decay for Ethereal/Classical to sound smoother
        if (style === 'ETHEREAL' || style === 'CLASSICAL') {
             gain.gain.linearRampToValueAtTime(0.01, t + dur + 0.1); 
        } else {
             gain.gain.exponentialRampToValueAtTime(0.01, t + dur);
        }

        osc.connect(gain);
        gain.connect(this.masterGain!);
        
        osc.start(t);
        osc.stop(t + dur + 0.2); // Stop slightly later for release
    });
  }
}

export const audio = new AudioController();
