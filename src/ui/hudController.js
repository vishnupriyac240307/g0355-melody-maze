/**
 * G0355 – Melody Maze
 * HUD & Dialog UI synchronization controller.
 */

import { GAME_STATES, NOTE_DEFS, RHYTHM_TYPES, formatNoteLabel } from '../core/constants.js';

export class HudController {
  constructor() {
    this.elLevelName = document.getElementById('hud-level-name');
    this.elStageName = document.getElementById('hud-stage-name');
    this.elBpm = document.getElementById('hud-bpm');
    this.elSeqStatus = document.getElementById('hud-seq-status');
    this.elCurrentNote = document.getElementById('hud-current-note');
    this.elSlots = document.getElementById('hud-sequence-slots');
    this.elAttempts = document.getElementById('hud-attempts');
    this.elMistakes = document.getElementById('hud-mistakes');
    this.elAccuracy = document.getElementById('hud-accuracy');
    this.elScore = document.getElementById('hud-score');
    this.elReplaysLeft = document.getElementById('hud-replays-left');
    this.btnReplay = document.getElementById('btn-replay-seq');
    this.elHintsLeft = document.getElementById('hud-hints-left');
    this.btnHint = document.getElementById('btn-hint');
    this.btnSpeed = document.getElementById('btn-speed-toggle');
    this.btnZoomOut = document.getElementById('btn-zoom-out');
    this.btnZoomIn = document.getElementById('btn-zoom-in');
    this.elModePill = document.getElementById('hud-mode-pill');
    this.elHintBanner = document.getElementById('hint-banner');
    this.elHintText = document.getElementById('hint-banner-text');
    this.btnLastClue = document.getElementById('btn-last-clue');
    this.elBeatCursor = document.getElementById('hud-beat-cursor');
    this.elFragments = document.getElementById('hud-fragments');
    this.elGatesCount = document.getElementById('hud-gates-count');
    this.elProgressFill = document.getElementById('hud-progress-fill');
    this.elConduits = document.getElementById('hud-conduits');
    this.elCombo = document.getElementById('hud-combo');
    this.elPlaybackBanner = document.getElementById('playback-banner');
    this.elPlaybackText = document.getElementById('playback-banner-text');
    this.elScaleBar = document.getElementById('scale-ref-bar');
    this.elToastStack = document.getElementById('toast-stack');

    this.lastSlotSignature = '';
    this.lastScaleSignature = '';
  }

  update(hud) {
    if (!hud) return;

    this.elLevelName.textContent = `Level ${hud.level.id}`;
    this.elStageName.textContent = `${hud.stageName} (${hud.stageIndex + 1}/${hud.totalStages})`;
    this.elBpm.textContent = `${hud.bpm} BPM`;

    this.elAttempts.textContent = Number.isFinite(hud.attemptsLeft)
      ? `${hud.attemptsLeft}/${hud.maxAttempts}`
      : '∞';
    this.elMistakes.textContent = String(hud.mistakes);
    this.elAccuracy.textContent = `${hud.accuracy}%`;
    this.elScore.textContent = hud.score.toLocaleString();
    this.elFragments.textContent = `Fragments: ${hud.fragmentsCollected}/${hud.totalFragments}`;
    if (this.elGatesCount && hud.totalGates > 0) {
      this.elGatesCount.textContent = `Gates: ${hud.gatesOpened}/${hud.totalGates}`;
    }
    if (this.elProgressFill && hud.totalGates > 0) {
      const pct = Math.min(100, Math.round((hud.gatesOpened / hud.totalGates) * 100));
      this.elProgressFill.style.inlineSize = `${pct}%`;
    }
    const mult = 1 + Math.min(4, Math.floor(Math.max(0, hud.combo - 1) / 2)) * 0.25;
    this.elCombo.classList.toggle('combo-hot', mult >= 1.5 && mult < 2);
    this.elCombo.classList.toggle('combo-max', mult >= 2);
    this.elCombo.textContent = mult >= 2
      ? `Combo: x2.0 MAX! (${hud.combo})`
      : mult >= 1.5
        ? `Combo: x${mult} (${hud.combo}✦)`
        : `Combo: x${mult}`;

    const speed = hud.playbackSpeed || 1;
    this.btnSpeed.textContent = speed === 0.75 ? '0.75×' : '1×';
    this.btnSpeed.setAttribute('aria-pressed', String(speed === 0.75));
    const zoom = hud.canvasZoom || 1;
    this.btnZoomOut.disabled = zoom <= 0.75;
    this.btnZoomIn.disabled = zoom >= 1.5;

    const modeTags = [];
    if (hud.practiceMode) modeTags.push('Practice');
    if (hud.isDaily) modeTags.push('Daily');
    else if (hud.seedLabel) modeTags.push(`Seed ${hud.seedLabel}`);
    if (modeTags.length > 0) {
      this.elModePill.hidden = false;
      this.elModePill.textContent = modeTags.join(' • ');
    } else {
      this.elModePill.hidden = true;
    }

    if (hud.totalConduits > 0) {
      this.elConduits.hidden = false;
      this.elConduits.textContent = `Conduits: ${hud.conduitsDone}/${hud.totalConduits}`;
    } else {
      this.elConduits.hidden = true;
    }

    this.elReplaysLeft.textContent = Number.isFinite(hud.replaysLeft) ? String(hud.replaysLeft) : '∞';
    this.btnReplay.disabled = hud.state === GAME_STATES.PLAYBACK || hud.replaysLeft <= 0;

    this.elHintsLeft.textContent = Number.isFinite(hud.hintsLeft) ? String(hud.hintsLeft) : '∞';
    this.btnHint.disabled = hud.state !== GAME_STATES.PLAYING || hud.hintsLeft <= 0;

    if (this.btnLastClue) {
      this.btnLastClue.hidden = !hud.hasClueHistory;
    }

    if (hud.activeHint && hud.activeHint.timer > 0 && hud.state === GAME_STATES.PLAYING) {
      this.elHintBanner.hidden = false;
      this.elHintText.textContent = hud.activeHint.text;
    } else {
      this.elHintBanner.hidden = true;
    }

    // Beat bar cursor sweep (0..102px)
    this.elBeatCursor.style.transform = `translateX(${Math.round(hud.beatPhase * 102)}px)`;

    const isPlayback = hud.state === GAME_STATES.PLAYBACK;
    this.elPlaybackBanner.hidden = !isPlayback;

    const notation = hud.notationMode || 'pitch';
    const palette = hud.sequence.palette;
    const stageCleared = hud.currentStep >= hud.sequence.steps.length;
    if (isPlayback) {
      this.elSeqStatus.textContent = 'Listening to Melody...';
      const activeIdx = hud.activePlaybackNote?.index;
      if (activeIdx !== undefined && hud.sequence.steps[activeIdx]) {
        const noteId = hud.sequence.steps[activeIdx].note;
        const def = NOTE_DEFS[noteId];
        const noteText = formatNoteLabel(noteId, notation, palette);
        const speedSuffix = hud.playbackSpeed === 0.75 ? ' (0.75× Slow)' : '';
        if (hud.visualHints === false) {
          this.elCurrentNote.textContent = `Playing Note ${activeIdx + 1}`;
          this.elPlaybackText.textContent = `Listen by Ear: Note ${activeIdx + 1}/${hud.sequence.steps.length}${speedSuffix}`;
        } else {
          this.elCurrentNote.textContent = `Playing: ${def.glyph} ${noteText}`;
          this.elPlaybackText.textContent = `Playing Note ${activeIdx + 1}/${hud.sequence.steps.length}: ${def.glyph} ${noteText}${speedSuffix}`;
        }
      } else {
        this.elCurrentNote.textContent = 'Listen...';
        this.elPlaybackText.textContent = 'Listening to the Melody Sequence...';
      }
    } else if (stageCleared) {
      this.elSeqStatus.textContent = 'Stage Harmonized!';
      this.elCurrentNote.textContent = hud.stageIndex + 1 < hud.totalStages ? 'Reach Checkpoint ✦' : 'Reach Exit Crystal!';
    } else {
      const step = hud.sequence.steps[hud.currentStep];
      const rBadge =
        step.rhythm === 'fast'
          ? RHYTHM_TYPES.FAST.label
          : step.rhythm === 'hold'
            ? RHYTHM_TYPES.HOLD.label
            : RHYTHM_TYPES.STEADY.label;
      this.elSeqStatus.textContent = `Step ${hud.currentStep + 1} / ${hud.sequence.steps.length}`;
      if (hud.level.id === 1 && hud.stageIndex === 0 && hud.visualHints !== false) {
        const def = NOTE_DEFS[step.note];
        const noteText = formatNoteLabel(step.note, notation, palette);
        this.elCurrentNote.textContent = `Tutorial Target: ${def.glyph} ${noteText}`;
      } else if (hud.level.rhythmStrict) {
        this.elCurrentNote.textContent = `Rhythm: ${rBadge}`;
      } else {
        this.elCurrentNote.textContent = 'Choose Matching Path';
      }
    }

    // Build / update sequence slots
    const activePlayIdx = isPlayback && hud.activePlaybackNote ? hud.activePlaybackNote.index : -1;
    const hintKey = `${hud.stageIndex}-${hud.currentStep}`;
    const isCurrentHinted = Boolean(hud.revealedHintSteps?.has(hintKey));
    const sig = `${hud.level.id}-${hud.stageIndex}-${hud.currentStep}-${activePlayIdx}-${isPlayback}-${isCurrentHinted}-${hud.visualHints !== false}-${notation}`;
    if (sig !== this.lastSlotSignature) {
      this.lastSlotSignature = sig;
      this.elSlots.innerHTML = '';

      hud.sequence.steps.forEach((step, idx) => {
        const li = document.createElement('li');
        li.className = 'seq-slot';
        const def = NOTE_DEFS[step.note];
        const solved = idx < hud.currentStep;
        const playingNow = isPlayback && idx === activePlayIdx;
        const isCurrent = !isPlayback && idx === hud.currentStep;
        const hinted = Boolean(hud.revealedHintSteps?.has(`${hud.stageIndex}-${idx}`));

        if (solved) li.classList.add('is-solved');
        if (playingNow) li.classList.add('is-playing');
        if (isCurrent) li.classList.add('is-current');
        if (!solved && hinted) li.classList.add('is-hinted');

        if (solved || (playingNow && hud.visualHints !== false) || hinted || (hud.level.id === 1 && hud.stageIndex === 0 && isCurrent && hud.visualHints !== false)) {
          li.textContent = `${def.glyph} ${formatNoteLabel(step.note, notation, palette)}`;
          li.style.borderColor = solved ? '#34d399' : hinted ? '#facc15' : def.color;
        } else {
          const rhythmHint =
            hud.level.rhythmStrict && step.rhythm !== 'steady'
              ? step.rhythm === 'hold'
                ? '━'
                : '⚡'
              : '';
          li.textContent = `${idx + 1}${rhythmHint}`;
        }
        this.elSlots.appendChild(li);
      });
    }

    // Build / update Low -> High Musical Scale Reference Bar
    if (this.elScaleBar && Array.isArray(palette)) {
      const sortedScale = [...new Set(palette)].sort(
        (a, b) => (NOTE_DEFS[a]?.freq || 0) - (NOTE_DEFS[b]?.freq || 0)
      );
      const activePlayNote = isPlayback && hud.visualHints !== false ? hud.activePlaybackNote?.note : null;
      const hintedNote = isCurrentHinted ? hud.sequence.steps[hud.currentStep]?.note : null;
      const highlightNote = activePlayNote || hintedNote || null;
      const scaleSig = `${hud.level.id}-${hud.stageIndex}-${sortedScale.join(',')}-${highlightNote}-${notation}-${hud.practiceMode}`;
      if (scaleSig !== this.lastScaleSignature) {
        this.lastScaleSignature = scaleSig;
        this.elScaleBar.innerHTML = '';
        sortedScale.forEach((noteId, idx) => {
          const def = NOTE_DEFS[noteId];
          if (!def) return;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'scale-chip';
          btn.dataset.note = noteId;
          btn.style.setProperty('--chip-color', def.color);
          if (highlightNote === noteId) btn.classList.add('is-active');
          if (hud.practiceMode) btn.classList.add('is-clickable');
          const pitchTag = idx === 0 ? 'Low ' : idx === sortedScale.length - 1 ? 'High ' : '';
          const noteLabel = formatNoteLabel(noteId, notation, palette);
          btn.textContent = `${def.glyph} ${noteLabel}`;
          btn.title = hud.practiceMode
            ? `Click to audition ${pitchTag}${noteLabel} (${Math.round(def.freq)} Hz)`
            : `${pitchTag}${noteLabel} (${Math.round(def.freq)} Hz) — Audition in Practice Mode`;
          this.elScaleBar.appendChild(btn);
        });
      }
    }
  }

  /** Display a brief floating toast notification (max 3 stacked). */
  showToast(message, variant = 'info', durationMs = 2400) {
    if (!this.elToastStack || !message) return;
    while (this.elToastStack.children.length >= 3) {
      this.elToastStack.firstElementChild?.remove();
    }
    const toast = document.createElement('div');
    toast.className = `toast-item toast-${variant}`;
    toast.textContent = message;
    this.elToastStack.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, durationMs);
  }
}
