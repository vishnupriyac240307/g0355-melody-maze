/**
 * G0355 – Melody Maze
 * HTML5 Canvas 2D Renderer: Dark Fantasy Environments, Glowing Musical Paths,
 * Beat-Synced Obstacles, Melody Explorer Animations, Particles, and Mini-Map.
 */

import { TILE_SIZE, TILES, PLAYER_ANIMS, formatNoteLabel } from '../core/constants.js';
import { getThemeConfig } from '../core/themes.js';

export class MazeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.viewW = 960;
    this.viewH = 576;
    this.zoom = 1;
    this.camX = 0;
    this.camY = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    // Ambient background stars & floating musical wisps
    this.stars = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 1.6,
    }));

    this.bgNotes = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vy: 0.012 + Math.random() * 0.02,
      sway: Math.random() * Math.PI * 2,
      glyph: ['♩', '♪', '♫', '♬', '✦'][i % 5],
      size: 13 + (i % 4) * 3,
      alpha: 0.1 + Math.random() * 0.16,
    }));
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = rect.width;
    this.viewH = rect.height;
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  triggerShake(intensity = 6, duration = 0.25) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  setZoom(zoom) {
    this.zoom = Math.max(0.75, Math.min(1.5, Number(zoom) || 1));
  }

  screenToWorldTile(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = sx / this.zoom + this.camX;
    const wy = sy / this.zoom + this.camY;
    return {
      x: Math.floor(wx / TILE_SIZE),
      y: Math.floor(wy / TILE_SIZE),
    };
  }

  render(game) {
    this.resize();
    const ctx = this.ctx;
    const { level, player, time, beatPhase, particles, floatingTexts, activePlaybackNote, victoryAnimTimer } = game;
    if (!level) return;

    const colors = level.config.colors;
    const worldW = level.width * TILE_SIZE;
    const worldH = level.height * TILE_SIZE;
    const scaledViewW = this.viewW / this.zoom;
    const scaledViewH = this.viewH / this.zoom;

    // Smoothly track player with camera, clamped neatly if maze fits inside viewport
    let targetCamX = player.x * TILE_SIZE - scaledViewW / 2;
    let targetCamY = player.y * TILE_SIZE - scaledViewH / 2;

    if (worldW <= scaledViewW) {
      targetCamX = (worldW - scaledViewW) / 2;
    } else {
      targetCamX = Math.max(-24, Math.min(worldW - scaledViewW + 24, targetCamX));
    }

    if (worldH <= scaledViewH) {
      targetCamY = (worldH - scaledViewH) / 2;
    } else {
      targetCamY = Math.max(-24, Math.min(worldH - scaledViewH + 24, targetCamY));
    }

    if (this.camX === 0 && this.camY === 0) {
      this.camX = targetCamX;
      this.camY = targetCamY;
    } else {
      this.camX += (targetCamX - this.camX) * 0.14;
      this.camY += (targetCamY - this.camY) * 0.14;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && !game.reducedMotion) {
      this.shakeTimer = Math.max(0, this.shakeTimer - 0.016);
      shakeX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity * 2;
    } else {
      this.shakeTimer = 0;
    }

    // 1. Background sky, soundwaves, stars & floating notes
    const uiThemeCfg = getThemeConfig(game.uiTheme);
    this.drawBackground(ctx, colors, level.config.theme, time, beatPhase, victoryAnimTimer, Boolean(game.reducedMotion), uiThemeCfg);

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(Math.round(-this.camX + shakeX), Math.round(-this.camY + shakeY));

    // 2. Floor, Void Chasms, Walls
    this.drawMazeTiles(ctx, level, colors, time, beatPhase);

    // 3. Pathfinding destination markers
    if (player.pathQueue.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(player.x * TILE_SIZE, player.y * TILE_SIZE);
      for (const pt of player.pathQueue) {
        ctx.lineTo((pt.x + 0.5) * TILE_SIZE, (pt.y + 0.5) * TILE_SIZE);
      }
      ctx.stroke();
      const last = player.pathQueue[player.pathQueue.length - 1];
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc((last.x + 0.5) * TILE_SIZE, (last.y + 0.5) * TILE_SIZE, 7 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Temporary Beat Bridges & Moving Platforms
    this.drawBridges(ctx, level.bridges, time);
    this.drawPlatforms(ctx, level.platforms, colors, time);

    // 4b. Active Harmonic Hint Trail & Beacon
    if (game.activeHint && game.activeHint.timer > 0) {
      this.drawHintTrail(ctx, player, game.activeHint, time);
    }

    // 4b2. Fragment Finder Radar Sonar
    if (game.fragmentRadarTarget && game.fragmentRadarTarget.timer > 0) {
      this.drawFragmentRadar(ctx, player, game.fragmentRadarTarget, time);
    }

    // 4c. Beat-Snap Poised Target Ring
    if (game.pendingBeatSnap?.pad) {
      const sp = game.pendingBeatSnap.pad;
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc((sp.x + 0.5) * TILE_SIZE, (sp.y + 0.5) * TILE_SIZE, 22 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Note Pads, Gates, Timed Switches, Conduits, Checkpoints, Exit
    this.drawNotePads(ctx, game, time, beatPhase, activePlaybackNote);
    this.drawGates(ctx, level, time);
    this.drawTimedSwitches(ctx, level.timedGates, time);
    this.drawCheckpoints(ctx, level.checkpoints, time);
    this.drawConduits(ctx, level.conduits, time);
    this.drawFragments(ctx, level.fragments, time);
    this.drawExit(ctx, level, time, beatPhase, victoryAnimTimer);

    // 6. Moving Barriers & Rotating Wave Hazards
    this.drawBarriers(ctx, level.barriers, colors, time);
    this.drawWaveHazards(ctx, level.waveHazards, time, beatPhase);

    // 7. Player Character (Melody Explorer)
    this.drawPlayer(ctx, player, time, beatPhase, game.state);

    // 8. Playback Ripples, Particles & Floating Callout Texts
    this.drawPlaybackRipples(ctx, game.playbackRipples || []);
    this.drawParticles(ctx, particles);
    this.drawFloatingTexts(ctx, floatingTexts);

    ctx.restore();

    // 9. Victory Harmony Restoration Waves (Level 4 Finale)
    if (victoryAnimTimer > 0) {
      this.drawVictoryOverlayWaves(ctx, victoryAnimTimer, time);
    }

    // 9b. Stage Transition Atmosphere Banner
    if (game.stageTransitionTimer > 0 && game.stageTransitionTitle) {
      this.drawStageTransitionBanner(ctx, game.stageTransitionTimer, game.stageTransitionTitle, colors);
    }

    // 10. Translucent Mini-Map Radar
    this.drawMiniMap(ctx, level, player, game.currentStage);
  }

  drawBackground(ctx, colors, theme, time, beatPhase, victoryTimer, reducedMotion = false, uiThemeCfg = null) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    grad.addColorStop(0, colors.bgTop);
    grad.addColorStop(1, colors.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle glowing radial aura reacting to beat
    const pulse = 0.08 + Math.sin(beatPhase * Math.PI * 2) * 0.03 + (victoryTimer > 0 ? 0.15 : 0);
    const rad = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.45,
      20,
      this.viewW * 0.5,
      this.viewH * 0.45,
      Math.max(this.viewW, this.viewH) * 0.65
    );
    rad.addColorStop(0, `rgba(168, 85, 247, ${pulse})`);
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Animated sound-wave aurora ribbons
    ctx.save();
    for (let wave = 0; wave < 2; wave++) {
      ctx.beginPath();
      const baseY = this.viewH * (wave === 0 ? 0.28 : 0.72);
      ctx.strokeStyle =
        wave === 0
          ? (uiThemeCfg?.ribbonA || 'rgba(34, 211, 238, 0.09)')
          : (uiThemeCfg?.ribbonB || 'rgba(236, 72, 153, 0.08)');
      ctx.lineWidth = theme === 'labyrinth' ? 2.2 : 3.5;
      for (let x = 0; x <= this.viewW; x += 24) {
        const y =
          baseY +
          Math.sin(x * 0.008 + time * (1.1 + wave * 0.4)) * 22 +
          Math.cos(x * 0.015 - time * 0.8) * 10;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Twinkling stars
    for (const s of this.stars) {
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase));
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x * this.viewW, s.y * this.viewH, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle 5-line musical staff watermark drifting softly in sky
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    const staffTop = this.viewH * 0.42;
    for (let line = 0; line < 5; line++) {
      const y = staffTop + line * 14 + Math.sin(beatPhase * Math.PI * 2 + line * 0.3) * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.viewW, y);
      ctx.stroke();
    }
    ctx.font = '72px Georgia, serif';
    ctx.fillStyle = 'rgba(196, 181, 253, 0.05)';
    ctx.fillText('𝄞', 28, staffTop + 48);
    ctx.restore();

    // Floating background musical glyphs
    if (!reducedMotion) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const n of this.bgNotes) {
        const py = ((n.y - time * n.vy) % 1 + 1) % 1;
        const px = n.x + Math.sin(time * 0.6 + n.sway) * 0.015;
        ctx.font = `${n.size}px system-ui, sans-serif`;
        ctx.fillStyle = `rgba(196, 181, 253, ${n.alpha})`;
        ctx.fillText(n.glyph, px * this.viewW, py * this.viewH);
      }
      ctx.restore();
    }
  }

  drawMazeTiles(ctx, level, colors, time, beatPhase) {
    const scaledViewW = this.viewW / this.zoom;
    const scaledViewH = this.viewH / this.zoom;
    const startX = Math.max(0, Math.floor(this.camX / TILE_SIZE) - 1);
    const endX = Math.min(level.width - 1, Math.ceil((this.camX + scaledViewW) / TILE_SIZE) + 1);
    const startY = Math.max(0, Math.floor(this.camY / TILE_SIZE) - 1);
    const endY = Math.min(level.height - 1, Math.ceil((this.camY + scaledViewH) / TILE_SIZE) + 1);

    const theme = level.config.theme;

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const t = level.grid[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        if (t === TILES.VOID) {
          // Deep starry chasm with glowing edge
          ctx.fillStyle = 'rgba(4, 5, 14, 0.88)';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          continue;
        }

        if (t === TILES.WALL) {
          // Styled 3D-bevel wall block
          ctx.fillStyle = colors.wallFill;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

          // Elevated top cap
          ctx.fillStyle = colors.wallTop;
          ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 8);

          // Glowing accent edge where wall borders walkable floor
          const southIsFloor = y + 1 < level.height && level.grid[y + 1][x] !== TILES.WALL;
          if (southIsFloor) {
            ctx.fillStyle = colors.wallStroke;
            ctx.globalAlpha = 0.45 + 0.15 * Math.sin(beatPhase * Math.PI * 2);
            ctx.fillRect(px + 2, py + TILE_SIZE - 5, TILE_SIZE - 4, 3);
            ctx.globalAlpha = 1;
          }

          if (theme === 'labyrinth') {
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 14);
            if ((x * 3 + y * 5) % 7 === 0) {
              const pulse = 0.35 + 0.45 * Math.sin(time * 4 + x + y);
              ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
              ctx.beginPath();
              ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2 - 2, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (theme === 'temple' && (x + y) % 5 === 0) {
            // Flickering Temple Rune Torch
            const flicker = 0.6 + 0.3 * Math.sin(time * 9 + x * 2);
            ctx.fillStyle = `rgba(45, 212, 191, ${0.22 * flicker})`;
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2 - 3, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(232, 121, 249, ${0.85 * flicker})`;
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2 - 3, 3.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (theme === 'harmonia' && (x + y) % 4 === 0) {
            // Royal golden palace filigree diamond
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(px + TILE_SIZE / 2, py + 8);
            ctx.lineTo(px + TILE_SIZE - 10, py + TILE_SIZE / 2 - 2);
            ctx.lineTo(px + TILE_SIZE / 2, py + TILE_SIZE - 12);
            ctx.lineTo(px + 10, py + TILE_SIZE / 2 - 2);
            ctx.closePath();
            ctx.stroke();
          } else if (theme === 'garden' && (x * 5 + y * 3) % 7 === 0) {
            // Swaying bioluminescent garden blossom on wall hedges
            const sway = Math.sin(time * 2.4 + x) * 2.2;
            ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2 + sway, py + TILE_SIZE / 2 - 3, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
            ctx.beginPath();
            ctx.arc(px + TILE_SIZE / 2 + sway, py + TILE_SIZE / 2 - 3, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }

        // Walkable floor tile (checkerboard + subtle piano/circuit inlay)
        ctx.fillStyle = (x + y) % 2 === 0 ? colors.floorA : colors.floorB;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);

        if (theme === 'garden' && (x * 7 + y * 13) % 11 === 0) {
          const sway = Math.sin(time * 2.2 + x + y) * 2;
          ctx.fillStyle = `rgba(56, 189, 248, ${0.22 + 0.1 * Math.sin(time * 2.5 + x)})`;
          ctx.beginPath();
          ctx.arc(px + TILE_SIZE * 0.5 + sway, py + TILE_SIZE * 0.5, 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'labyrinth' && (x + y) % 6 === 0) {
          ctx.fillStyle = `rgba(34, 211, 238, ${0.12 + 0.08 * Math.sin(beatPhase * Math.PI * 2)})`;
          ctx.fillRect(px + TILE_SIZE * 0.5 - 1.5, py + TILE_SIZE * 0.5 - 1.5, 3, 3);
        }
      }
    }
  }

  drawHintTrail(ctx, player, hint, time) {
    const fade = Math.min(1, hint.timer / 1.2);
    ctx.save();
    ctx.globalAlpha = 0.85 * fade;

    if (hint.path && hint.path.length > 0) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -time * 42;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(player.x * TILE_SIZE, player.y * TILE_SIZE);
      for (const pt of hint.path) {
        ctx.lineTo((pt.x + 0.5) * TILE_SIZE, (pt.y + 0.5) * TILE_SIZE);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pulsing golden beacon at target tile (Tier 2 or non-pad objective)
    if (hint.tier !== 1) {
      const tx = (hint.targetX + 0.5) * TILE_SIZE;
      const ty = (hint.targetY + 0.5) * TILE_SIZE;
      const pulseR = 20 + Math.sin(time * 6) * 5;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tx, ty, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Orbiting directional compass arrow + tile distance meter around Explorer
    const dx = hint.targetX + 0.5 - player.x;
    const dy = hint.targetY + 0.5 - player.y;
    const tileDist = Math.round(Math.hypot(dx, dy));
    if (tileDist >= 1) {
      const angle = Math.atan2(dy, dx);
      const px = player.x * TILE_SIZE;
      const py = player.y * TILE_SIZE;
      const orbitR = 28 + Math.sin(time * 5) * 2;
      const ax = px + Math.cos(angle) * orbitR;
      const ay = py + Math.sin(angle) * orbitR;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`${tileDist}t`, px + Math.cos(angle) * (orbitR + 13), py + Math.sin(angle) * (orbitR + 13));
    }

    ctx.restore();
  }

  drawFragmentRadar(ctx, player, radar, time) {
    const fade = Math.min(1, radar.timer / 0.8);
    const fx = (radar.x + 0.5) * TILE_SIZE;
    const fy = (radar.y + 0.5) * TILE_SIZE;
    const px = player.x * TILE_SIZE;
    const py = player.y * TILE_SIZE;

    ctx.save();
    ctx.globalAlpha = 0.85 * fade;

    // Expanding concentric sonar rings at nearest uncollected fragment
    for (let i = 0; i < 2; i++) {
      const wave = (time * 1.4 + i * 0.5) % 1;
      const r = 10 + wave * 42;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2 * (1 - wave);
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dotted sonar bearing ray + badge around Explorer
    const angle = Math.atan2(fy - py, fx - px);
    const tileDist = Math.max(1, Math.round(Math.hypot(fx - px, fy - py) / TILE_SIZE));
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(angle) * 20, py + Math.sin(angle) * 20);
    ctx.lineTo(px + Math.cos(angle) * Math.min(90, tileDist * TILE_SIZE), py + Math.sin(angle) * Math.min(90, tileDist * TILE_SIZE));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#fde047';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`♪ ${tileDist}t`, px + Math.cos(angle) * 38, py + Math.sin(angle) * 38);
    ctx.restore();
  }

  drawBridges(ctx, bridges, time) {
    for (const b of bridges) {
      const px = b.x * TILE_SIZE;
      const py = b.y * TILE_SIZE;
      if (b.solid) {
        const flicker = b.warning ? (Math.sin(time * 26) > 0 ? 0.35 : 0.9) : 0.88;
        ctx.save();
        ctx.globalAlpha = flicker;
        ctx.fillStyle = b.warning ? 'rgba(250, 204, 21, 0.32)' : 'rgba(34, 211, 238, 0.28)';
        ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        ctx.strokeStyle = b.warning ? '#facc15' : '#22d3ee';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        // Piano-key slats
        ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(px + 8, py + 10 + i * 11, TILE_SIZE - 16, 4);
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
        ctx.restore();
      }
    }
  }

  drawPlatforms(ctx, platforms, colors, time) {
    for (const p of platforms) {
      const px = p.x * TILE_SIZE;
      const py = p.y * TILE_SIZE;
      ctx.save();
      ctx.shadowColor = colors.accent;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);

      // Piano-key stripes on moving platform
      ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(px + 8 + i * 9, py + 8, 5, TILE_SIZE - 16);
      }
      ctx.fillStyle = `rgba(34, 211, 238, ${0.4 + 0.3 * Math.sin(time * 5)})`;
      ctx.fillRect(px + 10, py + 8, 3, 16);
      ctx.fillRect(px + 28, py + 8, 3, 16);
      ctx.restore();
    }
  }

  drawNotePads(ctx, game, time, beatPhase, activePlaybackNote) {
    const { level, currentStage, currentStep } = game;
    const strict = level.config.rhythmStrict;

    for (const pad of level.pads) {
      const cx = (pad.x + 0.5) * TILE_SIZE;
      const cy = (pad.y + 0.5) * TILE_SIZE;
      const isCurrentStep = pad.stage === currentStage && pad.step === currentStep;
      const isPlaybackFlash =
        activePlaybackNote &&
        activePlaybackNote.stage === pad.stage &&
        activePlaybackNote.note === pad.note &&
        isCurrentStep;

      ctx.save();

      // Glow aura
      if (pad.solved) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fill();
      } else if (isCurrentStep || isPlaybackFlash) {
        ctx.fillStyle = pad.glow;
        ctx.globalAlpha = isPlaybackFlash ? 0.65 : 0.28 + 0.14 * Math.sin(time * 4);
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Neon piano-key / crystal pad frame
      const r = 17;
      ctx.fillStyle = pad.wrongFlash > 0 ? 'rgba(244, 63, 94, 0.45)' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = pad.solved ? '#34d399' : pad.wrongFlash > 0 ? '#fb7185' : pad.color;
      ctx.lineWidth = isCurrentStep ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 8);
      ctx.fill();
      ctx.stroke();

      // Shrinking Rhythm Beat Ring + Sweet-Spot "NOW!" Guide on active pads
      if (!pad.solved && isCurrentStep && !pad.eliminatedByClue) {
        const phaseVal = pad.rhythm === 'fast' ? (beatPhase * 2) % 1 : beatPhase;
        const beatDist = Math.min(phaseVal, 1 - phaseVal);
        const inSweetSpot = strict && pad.rhythm !== 'hold' && beatDist <= 0.16;

        const ringRadius = 11 + (1 - phaseVal) * 14;
        ctx.strokeStyle = inSweetSpot ? '#fde047' : pad.color;
        ctx.globalAlpha = inSweetSpot ? 0.98 : strict ? 0.85 : 0.45;
        ctx.lineWidth = inSweetSpot ? 3.0 : strict ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (inSweetSpot) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, 22, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#090d1f';
          ctx.beginPath();
          ctx.roundRect(cx - 16, cy - 29, 32, 12, 4);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.1;
          ctx.stroke();

          ctx.fillStyle = '#fde047';
          ctx.font = '800 8px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('NOW!', cx, cy - 23);
        }
        ctx.globalAlpha = 1;
      }

      // Hold charge progress arc
      if (pad.holdProgress > 0 && !pad.solved) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pad.holdProgress);
        ctx.stroke();
      }

      // Note glyph + Note label
      ctx.fillStyle = pad.solved ? '#a7f3d0' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(pad.glyph, cx, cy - 5);
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillStyle = pad.solved ? '#6ee7b7' : pad.color;
      const palette = level.stageSequences[pad.stage]?.palette;
      const padText = formatNoteLabel(pad.note, game.notationMode || 'pitch', palette);
      ctx.fillText(padText, cx, cy + 8);

      // Rhythm type corner badge in Level 3 & 4
      if (strict && !pad.solved && pad.rhythm !== 'steady') {
        ctx.fillStyle = pad.rhythm === 'hold' ? '#facc15' : '#22d3ee';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillText(pad.rhythm === 'hold' ? '━' : '⚡', cx + 12, cy - 12);
      }

      // Eliminated decoy badge from Clue
      if (pad.eliminatedByClue && !pad.solved) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
        ctx.beginPath();
        ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 8);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 9);
        ctx.lineTo(cx + 9, cy + 9);
        ctx.moveTo(cx + 9, cy - 9);
        ctx.lineTo(cx - 9, cy + 9);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  drawGates(ctx, level, time) {
    const allGates = [...level.gates, ...level.timedGates];
    for (const g of allGates) {
      if (g.open) continue;
      const x = (g.x ?? g.gateX) * TILE_SIZE;
      const y = (g.y ?? g.gateY) * TILE_SIZE;
      const cx = x + TILE_SIZE / 2;
      const cy = y + TILE_SIZE / 2;

      ctx.save();
      const color = g.color || '#f472b6';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);

      // Vertical glowing harp-string bars
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i++) {
        const bx = cx + i * 7;
        const vib = Math.sin(time * 10 + i) * 1.5;
        ctx.beginPath();
        ctx.moveTo(bx + vib, y + 5);
        ctx.lineTo(bx - vib, y + TILE_SIZE - 5);
        ctx.stroke();
      }

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);

      // Lock icon or Timed indicator
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.durationSec ? '⏱' : '𝄞', cx, cy);
      ctx.restore();
    }

    // Draw countdown ring on OPEN timed gates
    for (const tg of level.timedGates) {
      if (!tg.open || tg.remainingSec <= 0) continue;
      const cx = (tg.gateX + 0.5) * TILE_SIZE;
      const cy = (tg.gateY + 0.5) * TILE_SIZE;
      const ratio = tg.remainingSec / tg.durationSec;
      ctx.save();
      ctx.strokeStyle = ratio < 0.3 ? '#fb7185' : '#2dd4bf';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawTimedSwitches(ctx, timedGates, time) {
    for (const tg of timedGates) {
      const cx = (tg.switchX + 0.5) * TILE_SIZE;
      const cy = (tg.switchY + 0.5) * TILE_SIZE;
      ctx.save();
      ctx.strokeStyle = tg.open ? '#2dd4bf' : '#facc15';
      ctx.fillStyle = tg.open ? 'rgba(45, 212, 191, 0.25)' : 'rgba(250, 204, 21, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 14 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏱', cx, cy);
      ctx.restore();
    }
  }

  drawCheckpoints(ctx, checkpoints, time) {
    for (const cp of checkpoints) {
      const cx = (cp.x + 0.5) * TILE_SIZE;
      const cy = (cp.y + 0.5) * TILE_SIZE;
      ctx.save();
      const color = cp.reached ? '#34d399' : '#38bdf8';
      ctx.strokeStyle = color;
      ctx.fillStyle = cp.reached ? 'rgba(52, 211, 153, 0.2)' : 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 9 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦', cx, cy);
      ctx.restore();
    }
  }

  drawConduits(ctx, conduits, time) {
    for (const c of conduits) {
      const cx = (c.x + 0.5) * TILE_SIZE;
      const cy = (c.y + 0.5) * TILE_SIZE;
      ctx.save();
      const rot = time * (c.activated ? 2.8 : 1.0);
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = c.activated ? '#34d399' : '#f59e0b';
      ctx.shadowColor = c.activated ? '#34d399' : '#f59e0b';
      ctx.shadowBlur = c.activated ? 16 : 8;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawFragments(ctx, fragments, time) {
    for (const f of fragments) {
      if (f.collected) continue;
      const cx = (f.x + 0.5) * TILE_SIZE;
      const cy = (f.y + 0.5) * TILE_SIZE + Math.sin(time * 3.5 + f.x) * 3;
      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', cx, cy);
      ctx.restore();
    }
  }

  drawExit(ctx, level, time, beatPhase, victoryTimer) {
    const cx = (level.exit.x + 0.5) * TILE_SIZE;
    const cy = (level.exit.y + 0.5) * TILE_SIZE;
    const isFinale = level.config.id === 4;
    ctx.save();
    const radius = 19 + Math.sin(beatPhase * Math.PI * 2) * 2.5 + (victoryTimer > 0 ? 10 : 0);
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 1.4);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, isFinale ? '#ec4899' : '#38bdf8');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(time * 0.9);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const r = i % 2 === 0 ? 16 : 9;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = isFinale ? '#facc15' : '#67e8f9';
    ctx.fill();
    ctx.stroke();

    if (isFinale) {
      // Orbiting crystal shards around the Central Harmony Crystal
      for (let k = 0; k < 4; k++) {
        const ang = time * 1.4 + (k * Math.PI) / 2;
        const ox = Math.cos(ang) * 24;
        const oy = Math.sin(ang) * 24;
        ctx.fillStyle = k % 2 === 0 ? '#22d3ee' : '#ec4899';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawBarriers(ctx, barriers, colors, time) {
    for (const b of barriers) {
      const curX = b.restX + (b.x - b.restX) * b.progress;
      const curY = b.restY + (b.y - b.restY) * b.progress;
      const px = curX * TILE_SIZE;
      const py = curY * TILE_SIZE;
      ctx.save();
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#31102f';
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.strokeStyle = b.closed ? '#fb7185' : '#c084fc';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);

      ctx.strokeStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(px + 10, py + 10 + Math.sin(time * 8) * 2);
      ctx.lineTo(px + TILE_SIZE - 10, py + TILE_SIZE - 10);
      ctx.moveTo(px + TILE_SIZE - 10, py + 10);
      ctx.lineTo(px + 10, py + TILE_SIZE - 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawWaveHazards(ctx, waveHazards, time, beatPhase) {
    for (const w of waveHazards) {
      const cx = (w.x + 0.5) * TILE_SIZE;
      const cy = (w.y + 0.5) * TILE_SIZE;
      ctx.save();
      // Emitter core
      ctx.fillStyle = w.active ? '#f43f5e' : '#7c3aed';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();

      // Rotating sonic ring
      ctx.translate(cx, cy);
      ctx.rotate(time * 2.5);
      ctx.strokeStyle = w.active ? 'rgba(251, 113, 133, 0.9)' : 'rgba(167, 139, 250, 0.4)';
      ctx.lineWidth = w.active ? 3.2 : 1.5;
      const r = w.active ? w.radius * TILE_SIZE * w.pulseScale : 14 + Math.sin(beatPhase * Math.PI * 2) * 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawPlayer(ctx, player, time, beatPhase, gameState) {
    const px = player.x * TILE_SIZE;
    const py = player.y * TILE_SIZE;

    // Trail wisps when walking/running
    for (const tr of player.trail) {
      ctx.fillStyle = `rgba(34, 211, 238, ${tr.life * 0.65})`;
      ctx.beginPath();
      ctx.arc(tr.x * TILE_SIZE, tr.y * TILE_SIZE + 6, 4 * (tr.life / 0.35), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    let bobY = Math.sin(time * 4) * 1.8;
    let scaleX = 1;
    let scaleY = 1;
    let rot = 0;

    if (player.anim === PLAYER_ANIMS.WALK) {
      bobY = -Math.abs(Math.sin(player.stepPhase)) * 4;
    } else if (player.anim === PLAYER_ANIMS.RUN) {
      bobY = -Math.abs(Math.sin(player.stepPhase)) * 6.5;
      scaleX = 1.06;
      scaleY = 0.94;
    } else if (player.anim === PLAYER_ANIMS.SELECT) {
      const p = Math.min(1, player.animTimer / 0.4);
      bobY = -Math.sin(p * Math.PI) * 10;
      scaleX = 1 + Math.sin(p * Math.PI) * 0.14;
      scaleY = scaleX;
    } else if (player.anim === PLAYER_ANIMS.CELEBRATE || player.anim === PLAYER_ANIMS.VICTORY) {
      bobY = -Math.abs(Math.sin(time * 7)) * 12;
      rot = Math.sin(time * 8) * 0.14;
    } else if (player.anim === PLAYER_ANIMS.ERROR) {
      bobY = 0;
      rot = Math.sin(time * 45) * 0.25;
    }

    if (player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Listening aura during sequence playback
    if (gameState === 'playback') {
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + 0.35 * Math.sin(beatPhase * Math.PI * 2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 20 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(px, py + 15, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(px, py + bobY);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);

    // Flowing scarf/cloak
    ctx.fillStyle = player.anim === PLAYER_ANIMS.ERROR ? '#fb7185' : '#7c3aed';
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(9, 2);
    ctx.lineTo(12, 15);
    ctx.lineTo(0, 12);
    ctx.lineTo(-12, 15);
    ctx.closePath();
    ctx.fill();

    // Explorer Hooded Head
    ctx.fillStyle = '#312e81';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -3, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing Visor Eyes facing movement direction
    const eyeOffsetX = player.facingX * 3;
    const eyeOffsetY = player.facingY * 2;
    ctx.fillStyle = player.anim === PLAYER_ANIMS.ERROR ? '#fda4af' : '#22d3ee';
    ctx.beginPath();
    ctx.arc(-3.2 + eyeOffsetX, -3 + eyeOffsetY, 2.1, 0, Math.PI * 2);
    ctx.arc(3.2 + eyeOffsetX, -3 + eyeOffsetY, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Floating Musical Lantern Note Orb beside Explorer
    const orbX = 13;
    const orbY = -8 + Math.sin(time * 5) * 2.5;
    ctx.fillStyle = '#facc15';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawPlaybackRipples(ctx, ripples) {
    for (const r of ripples) {
      const progress = 1 - r.life / r.maxLife;
      const alpha = Math.max(0, r.life / r.maxLife);
      const px = r.x * TILE_SIZE;
      const py = r.y * TILE_SIZE;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (r.kind === 'lead') {
        const rad = 16 + progress * 54;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3;
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (r.kind === 'echo') {
        const rad = 12 + progress * 44;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (r.kind === 'bass') {
        // Deep horizontal sub-wave bars beneath explorer
        ctx.fillStyle = r.color;
        const spread = 14 + progress * 28;
        const barH = 5 * (1 - progress * 0.5);
        ctx.fillRect(px - spread, py + 18, spread * 2, barH);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py + 12, 18 + progress * 46, 8 + progress * 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.glyph) {
        ctx.font = `bold ${p.size || 14}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.glyph, p.x * TILE_SIZE, p.y * TILE_SIZE);
      } else {
        ctx.beginPath();
        ctx.arc(p.x * TILE_SIZE, p.y * TILE_SIZE, p.size || 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, floatingTexts) {
    for (const ft of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#020617';
      ctx.fillText(ft.text, ft.x * TILE_SIZE + 1, ft.y * TILE_SIZE + 1);
      ctx.fillStyle = ft.color || '#facc15';
      ctx.fillText(ft.text, ft.x * TILE_SIZE, ft.y * TILE_SIZE);
      ctx.restore();
    }
  }

  drawStageTransitionBanner(ctx, timer, title, colors) {
    const alpha = Math.min(1, timer / 0.55) * 0.92;
    ctx.save();
    ctx.globalAlpha = alpha;
    const bandY = this.viewH * 0.16;
    const grad = ctx.createLinearGradient(0, bandY - 22, 0, bandY + 22);
    grad.addColorStop(0, 'rgba(6, 7, 20, 0)');
    grad.addColorStop(0.5, 'rgba(14, 18, 44, 0.86)');
    grad.addColorStop(1, 'rgba(6, 7, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, bandY - 22, this.viewW, 44);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = colors.accent || '#22d3ee';
    ctx.fillText(`✦  ${title}  ✦`, this.viewW / 2, bandY);
    ctx.restore();
  }

  drawVictoryOverlayWaves(ctx, victoryTimer, time) {
    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const r = ((time * 160 + i * 95) % 420);
      const alpha = Math.max(0, 1 - r / 420) * 0.55;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(250, 204, 21, ${alpha})` : `rgba(34, 211, 238, ${alpha})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawMiniMap(ctx, level, player) {
    const scale = 3.2;
    const pad = 10;
    const mapW = level.width * scale;
    const mapH = level.height * scale;
    const ox = this.viewW - mapW - pad - 8;
    const oy = pad + 8;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 28, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(ox - 5, oy - 5, mapW + 10, mapH + 10, 8);
    ctx.fill();
    ctx.stroke();

    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const t = level.grid[y][x];
        if (t === TILES.WALL || t === TILES.VOID) continue;
        ctx.fillStyle = t === TILES.EXIT ? '#facc15' : t === TILES.CHECKPOINT ? '#38bdf8' : 'rgba(148, 163, 184, 0.38)';
        ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
      }
    }

    // Closed gates
    for (const g of level.gates) {
      if (g.open) continue;
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(ox + g.x * scale, oy + g.y * scale, scale, scale);
    }

    // Player dot
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(ox + player.x * scale, oy + player.y * scale, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
