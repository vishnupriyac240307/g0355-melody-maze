/**
 * G0355 – Melody Maze
 * Original Web Audio API Synthesizer, Scheduler, Reverb, Ambience & SFX Engine.
 * Audio playback uses AudioContext.currentTime for sample-accurate timing and visual sync.
 */

import { NOTE_DEFS } from './constants.js';

export class AudioEngine {
  constructor(settings) {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbSend = null;
    this.compressor = null;

    this.settings = { ...settings };
    this.ambientTimer = null;
    this.ambientStep = 0;
    this.currentTheme = 'menu';
    this.currentBpm = 90;
    this.activePlaybackTimers = [];
    this.activeOscillators = new Set();
    this.isSequencePlaying = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      // Stereo feedback delay reverb bus for magical Harmonia resonance
      const delayL = this.ctx.createDelay(1.0);
      const delayR = this.ctx.createDelay(1.0);
      delayL.delayTime.value = 0.24;
      delayR.delayTime.value = 0.34;
      const fbFilter = this.ctx.createBiquadFilter();
      fbFilter.type = 'lowpass';
      fbFilter.frequency.value = 2600;
      const fbGain = this.ctx.createGain();
      fbGain.gain.value = 0.28;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.32;

      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 1.0;
      this.reverbSend.connect(delayL);
      this.reverbSend.connect(delayR);
      delayL.connect(fbFilter);
      delayR.connect(fbFilter);
      fbFilter.connect(fbGain);
      fbGain.connect(delayL);
      delayL.connect(wetGain);
      delayR.connect(wetGain);
      wetGain.connect(this.compressor);

      this.musicGain.connect(this.compressor);
      this.sfxGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applySettings(this.settings);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.42, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.02);
  }

  duckAmbience(ducked) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const target = ducked ? this.settings.musicVolume * 0.14 : this.settings.musicVolume * 0.42;
    this.musicGain.gain.setTargetAtTime(target, now, 0.08);
  }

  /**
   * Schedule a single synthesized musical tone at an exact AudioContext timestamp.
   */
  scheduleTone({
    freq,
    startTime,
    duration = 0.45,
    timbre = 'garden',
    gainLevel = 0.34,
    destination = 'sfx',
    reverbAmount = 0.4,
    detuneCents = 0,
  }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bus = destination === 'music' ? this.musicGain : this.sfxGain;
    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc2Gain = ctx.createGain();

    if (timbre === 'garden') {
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      osc2Gain.gain.setValueAtTime(0.28, startTime);
      filter.frequency.setValueAtTime(3400, startTime);
      filter.frequency.exponentialRampToValueAtTime(900, startTime + duration);
    } else if (timbre === 'temple') {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.0, startTime);
      osc2Gain.gain.setValueAtTime(0.35, startTime);
      filter.frequency.setValueAtTime(4200, startTime);
      filter.frequency.exponentialRampToValueAtTime(1100, startTime + duration);
    } else if (timbre === 'labyrinth') {
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(freq * 1.004, startTime);
      osc2Gain.gain.setValueAtTime(0.22, startTime);
      filter.type = 'lowpass';
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(4800, startTime);
      filter.frequency.exponentialRampToValueAtTime(750, startTime + duration);
    } else if (timbre === 'harmonia') {
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 1.5, startTime); // fifth shimmer
      osc2Gain.gain.setValueAtTime(0.22, startTime);
      filter.frequency.setValueAtTime(4600, startTime);
      filter.frequency.exponentialRampToValueAtTime(1400, startTime + duration);
    } else if (timbre === 'echo') {
      // Hollow, band-limited, eerie decoy echo timbre
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 0.992, startTime);
      osc2Gain.gain.setValueAtTime(0.4, startTime);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.2, startTime);
      filter.Q.value = 2.0;
    } else if (timbre === 'bassLayer') {
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 0.5, startTime);
      osc2Gain.gain.setValueAtTime(0.45, startTime);
      filter.frequency.setValueAtTime(700, startTime);
    }

    osc1.frequency.setValueAtTime(freq, startTime);
    if (detuneCents !== 0) {
      osc1.detune.setValueAtTime(detuneCents, startTime);
      osc2.detune.setValueAtTime(detuneCents, startTime);
    }

    // Envelope (click-free attack & release)
    const attack = timbre === 'echo' ? 0.045 : 0.012;
    const release = Math.min(0.18, duration * 0.45);
    out.gain.setValueAtTime(0.0001, startTime);
    out.gain.linearRampToValueAtTime(gainLevel, startTime + attack);
    out.gain.exponentialRampToValueAtTime(gainLevel * 0.55, startTime + Math.max(attack + 0.02, duration - release));
    out.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.06);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(out);
    out.connect(bus);

    if (reverbAmount > 0 && this.reverbSend) {
      const rev = ctx.createGain();
      rev.gain.value = reverbAmount;
      out.connect(rev);
      rev.connect(this.reverbSend);
    }

    this.activeOscillators.add(osc1);
    this.activeOscillators.add(osc2);
    const cleanup = () => {
      this.activeOscillators.delete(osc1);
      this.activeOscillators.delete(osc2);
    };
    osc1.onended = cleanup;

    osc1.start(startTime);
    osc2.start(startTime);
    const stopAt = startTime + duration + 0.08;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  playNoteNow(noteId, timbre = 'garden', duration = 0.42, gainLevel = 0.34) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const def = NOTE_DEFS[noteId];
    if (!def) return;
    this.scheduleTone({
      freq: def.freq,
      startTime: ctx.currentTime + 0.005,
      duration,
      timbre,
      gainLevel,
      reverbAmount: 0.45,
    });
  }

  /**
   * Play an entire stage musical sequence with optional echo distractors and bass layer.
   * Invokes onNoteEvent(evt) synced cleanly to audio timestamps via requestAnimationFrame-friendly timings.
   */
  playSequence(sequenceData, { timbre = 'garden', bpm = 96, onNoteEvent, onComplete }) {
    this.stopSequencePlayback();
    const ctx = this.ensureContext();
    if (!ctx) {
      onComplete?.();
      return;
    }

    this.isSequencePlaying = true;
    this.duckAmbience(true);

    const secPerBeat = 60 / bpm;
    const leadStart = ctx.currentTime + 0.12;
    let cursorSec = 0;

    sequenceData.steps.forEach((step, idx) => {
      if (step.restBeforeBeats) {
        cursorSec += step.restBeforeBeats * secPerBeat;
      }

      const noteDef = NOTE_DEFS[step.note];
      const durSec = Math.max(0.22, step.beats * secPerBeat * 0.88);
      const stepAbsSec = leadStart + cursorSec;

      if (noteDef) {
        this.scheduleTone({
          freq: noteDef.freq,
          startTime: stepAbsSec,
          duration: durSec,
          timbre,
          gainLevel: 0.38,
          reverbAmount: 0.42,
        });
      }

      // Optional counter-layer voice (Level 4)
      if (step.bassNote && NOTE_DEFS[step.bassNote]) {
        this.scheduleTone({
          freq: NOTE_DEFS[step.bassNote].freq * 0.5,
          startTime: stepAbsSec,
          duration: durSec * 1.05,
          timbre: 'bassLayer',
          gainLevel: 0.2,
          reverbAmount: 0.2,
        });
      }

      // Schedule visual sync callback
      const delayMs = Math.max(0, (stepAbsSec - ctx.currentTime) * 1000);
      const tId = window.setTimeout(() => {
        if (!this.isSequencePlaying) return;
        onNoteEvent?.({
          type: 'lead',
          index: idx,
          step,
          bassNote: step.bassNote || null,
          durationMs: durSec * 1000,
        });
      }, delayMs);
      this.activePlaybackTimers.push(tId);

      // Optional Echo distractor note (Level 2 & 4)
      if (step.echoDistractor && NOTE_DEFS[step.echoDistractor]) {
        const echoOffset = Math.min(0.26, secPerBeat * 0.42);
        const echoAbsSec = stepAbsSec + echoOffset;
        this.scheduleTone({
          freq: NOTE_DEFS[step.echoDistractor].freq,
          startTime: echoAbsSec,
          duration: 0.28,
          timbre: 'echo',
          gainLevel: 0.14,
          reverbAmount: 0.78,
          detuneCents: -14,
        });

        const echoDelayMs = Math.max(0, (echoAbsSec - ctx.currentTime) * 1000);
        const eId = window.setTimeout(() => {
          if (!this.isSequencePlaying) return;
          onNoteEvent?.({
            type: 'echo',
            index: idx,
            note: step.echoDistractor,
          });
        }, echoDelayMs);
        this.activePlaybackTimers.push(eId);
      }

      cursorSec += step.beats * secPerBeat;
    });

    const totalMs = Math.max(200, (leadStart + cursorSec - ctx.currentTime) * 1000 + 220);
    const endTimer = window.setTimeout(() => {
      this.isSequencePlaying = false;
      this.duckAmbience(false);
      onComplete?.();
    }, totalMs);
    this.activePlaybackTimers.push(endTimer);
  }

  stopSequencePlayback() {
    this.isSequencePlaying = false;
    for (const id of this.activePlaybackTimers) {
      window.clearTimeout(id);
    }
    this.activePlaybackTimers = [];
    this.duckAmbience(false);
  }

  playCorrectNote(noteId, timbre = 'garden', rhythmQuality = 'steady') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const def = NOTE_DEFS[noteId];
    if (!def) return;
    const now = ctx.currentTime + 0.005;

    this.scheduleTone({
      freq: def.freq,
      startTime: now,
      duration: rhythmQuality === 'hold' ? 0.72 : 0.42,
      timbre,
      gainLevel: 0.36,
      reverbAmount: 0.48,
    });

    if (rhythmQuality === 'perfect') {
      // Shimmering octave harmonic confirmation
      this.scheduleTone({
        freq: def.freq * 2,
        startTime: now + 0.04,
        duration: 0.32,
        timbre: 'harmonia',
        gainLevel: 0.16,
        reverbAmount: 0.55,
      });
    }
  }

  playIncorrect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.005;
    // Dissonant tritone buzz
    this.scheduleTone({ freq: 155.56, startTime: now, duration: 0.24, timbre: 'labyrinth', gainLevel: 0.26, reverbAmount: 0.1 });
    this.scheduleTone({ freq: 220.0,  startTime: now, duration: 0.24, timbre: 'labyrinth', gainLevel: 0.22, reverbAmount: 0.1 });
    this.scheduleTone({ freq: 110.0,  startTime: now + 0.11, duration: 0.28, timbre: 'bassLayer', gainLevel: 0.28, reverbAmount: 0.15 });
  }

  playEchoWarning(noteId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const def = NOTE_DEFS[noteId];
    if (!def) return;
    this.scheduleTone({
      freq: def.freq,
      startTime: ctx.currentTime + 0.01,
      duration: 0.34,
      timbre: 'echo',
      gainLevel: 0.18,
      reverbAmount: 0.85,
      detuneCents: -18,
    });
  }

  playGateUnlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      this.scheduleTone({
        freq: f,
        startTime: now + i * 0.065,
        duration: 0.38,
        timbre: 'harmonia',
        gainLevel: 0.22,
        reverbAmount: 0.6,
      });
    });
  }

  playFragmentPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.005;
    this.scheduleTone({ freq: 659.25, startTime: now, duration: 0.22, timbre: 'garden', gainLevel: 0.24, reverbAmount: 0.55 });
    this.scheduleTone({ freq: 987.77, startTime: now + 0.07, duration: 0.3, timbre: 'garden', gainLevel: 0.22, reverbAmount: 0.65 });
  }

  playConduitActivate() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.005;
    [329.63, 415.30, 493.88, 659.25].forEach((f, i) => {
      this.scheduleTone({ freq: f, startTime: now + i * 0.05, duration: 0.32, timbre: 'labyrinth', gainLevel: 0.22, reverbAmount: 0.5 });
    });
  }

  playStageClear() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
      this.scheduleTone({ freq: f, startTime: now + i * 0.09, duration: 0.45, timbre: 'harmonia', gainLevel: 0.24, reverbAmount: 0.6 });
    });
  }

  playLevelComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    const melody = [
      { f: 261.63, t: 0, d: 0.25 },
      { f: 329.63, t: 0.12, d: 0.25 },
      { f: 392.00, t: 0.24, d: 0.25 },
      { f: 523.25, t: 0.38, d: 0.55 },
      { f: 659.25, t: 0.52, d: 0.65 },
    ];
    melody.forEach((m) => {
      this.scheduleTone({ freq: m.f, startTime: now + m.t, duration: m.d, timbre: 'harmonia', gainLevel: 0.26, reverbAmount: 0.65 });
    });
  }

  playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.03;
    const fanfare = [
      { f: 261.63, t: 0.00, d: 0.45 },
      { f: 329.63, t: 0.14, d: 0.45 },
      { f: 392.00, t: 0.28, d: 0.45 },
      { f: 523.25, t: 0.44, d: 0.65 },
      { f: 493.88, t: 0.68, d: 0.35 },
      { f: 587.33, t: 0.86, d: 0.35 },
      { f: 659.25, t: 1.06, d: 0.90 },
      { f: 783.99, t: 1.24, d: 1.10 },
      { f: 1046.50, t: 1.44, d: 1.35 },
    ];
    fanfare.forEach((n) => {
      this.scheduleTone({ freq: n.f, startTime: now + n.t, duration: n.d, timbre: 'harmonia', gainLevel: 0.25, reverbAmount: 0.72 });
      this.scheduleTone({ freq: n.f * 0.5, startTime: now + n.t, duration: n.d, timbre: 'bassLayer', gainLevel: 0.15, reverbAmount: 0.3 });
    });
  }

  playBeatTick(isAccent = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.002;
    this.scheduleTone({
      freq: isAccent ? 880 : 620,
      startTime: now,
      duration: 0.06,
      timbre: 'temple',
      gainLevel: isAccent ? 0.11 : 0.06,
      reverbAmount: 0.12,
    });
  }

  startAmbience(theme = 'menu', bpm = 86) {
    this.stopAmbience();
    this.currentTheme = theme;
    this.currentBpm = bpm;

    const scales = {
      menu:      ['C4', 'E4', 'G4', 'B4', 'C5', 'G4'],
      garden:    ['C4', 'D4', 'E4', 'G4', 'A4', 'G4'],
      temple:    ['D4', 'F4', 'A4', 'C5', 'A4', 'E4'],
      labyrinth: ['E4', 'G4', 'B4', 'D5', 'Cs5', 'B4'],
      harmonia:  ['C4', 'Eb4', 'G4', 'Bb4', 'D5', 'G4'],
    };

    const intervalMs = Math.round((60 / Math.max(60, bpm)) * 2000); // half-note atmospheric pulse
    this.ambientStep = 0;

    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.settings.muted || this.settings.musicVolume <= 0.01) {
        return;
      }
      const notes = scales[this.currentTheme] || scales.menu;
      const noteId = notes[this.ambientStep % notes.length];
      const def = NOTE_DEFS[noteId];
      if (def) {
        const now = this.ctx.currentTime + 0.02;
        this.scheduleTone({
          freq: def.freq * 0.5,
          startTime: now,
          duration: (intervalMs / 1000) * 0.92,
          timbre: 'harmonia',
          gainLevel: 0.18,
          destination: 'music',
          reverbAmount: 0.7,
        });
      }
      this.ambientStep++;
    }, intervalMs);
  }

  stopAmbience() {
    if (this.ambientTimer) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}
