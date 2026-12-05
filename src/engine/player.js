/**
 * G0355 – Melody Maze
 * Melody Explorer character: smooth corner-assisted movement, click/tap pathfollowing,
 * and 7 distinct animation states.
 */

import { PLAYER_ANIMS } from '../core/constants.js';

export class Player {
  constructor(tileX, tileY) {
    this.x = tileX + 0.5;
    this.y = tileY + 0.5;
    this.vx = 0;
    this.vy = 0;
    this.facingX = 1;
    this.facingY = 0;
    this.radius = 0.30;

    this.baseSpeed = 4.4;
    this.runMultiplier = 1.48;
    this.isRunning = false;

    this.anim = PLAYER_ANIMS.IDLE;
    this.animTimer = 0;
    this.actionLockTimer = 0;
    this.invulnTimer = 0;
    this.stepPhase = 0;

    this.pathQueue = [];
    this.safeTile = { x: tileX, y: tileY };
    this.trail = [];
  }

  setPositionTile(tx, ty) {
    this.x = tx + 0.5;
    this.y = ty + 0.5;
    this.vx = 0;
    this.vy = 0;
    this.pathQueue = [];
    this.safeTile = { x: tx, y: ty };
  }

  setPath(path) {
    this.pathQueue = path ? [...path] : [];
  }

  clearPath() {
    this.pathQueue = [];
  }

  triggerAnim(anim, duration = 0.55) {
    this.anim = anim;
    this.animTimer = 0;
    this.actionLockTimer = duration;
  }

  getTile() {
    return {
      x: Math.floor(this.x),
      y: Math.floor(this.y),
    };
  }

  /**
   * Update movement, collision sliding, pathfollowing, and animation state.
   */
  update(dt, inputDir, wantRun, canOccupyPoint) {
    this.animTimer += dt;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    let dirX = inputDir.x;
    let dirY = inputDir.y;

    // Manual keyboard/D-pad input overrides auto pathfinding
    if (Math.abs(dirX) > 0.05 || Math.abs(dirY) > 0.05) {
      this.pathQueue = [];
    } else if (this.pathQueue.length > 0) {
      const target = this.pathQueue[0];
      const tx = target.x + 0.5;
      const ty = target.y + 0.5;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.12) {
        this.x = tx;
        this.y = ty;
        this.pathQueue.shift();
      } else {
        dirX = dx / dist;
        dirY = dy / dist;
      }
    }

    const mag = Math.hypot(dirX, dirY);
    if (mag > 0.01) {
      dirX /= mag;
      dirY /= mag;
      this.facingX = dirX;
      this.facingY = dirY;
    }

    this.isRunning = Boolean(wantRun) && mag > 0.01;
    const speed = this.baseSpeed * (this.isRunning ? this.runMultiplier : 1);

    this.vx = dirX * speed;
    this.vy = dirY * speed;

    // Axis-separated movement with corner-assist nudging
    if (Math.abs(this.vx) > 0.0001) {
      const nx = this.x + this.vx * dt;
      if (canOccupyPoint(nx, this.y, this.radius)) {
        this.x = nx;
      } else {
        // Gentle vertical corner assist around tile edges
        const tileCenterY = Math.floor(this.y) + 0.5;
        const diffY = tileCenterY - this.y;
        if (Math.abs(diffY) > 0.02 && Math.abs(diffY) < 0.42) {
          const nudgeY = this.y + Math.sign(diffY) * Math.min(Math.abs(diffY), speed * dt * 0.85);
          if (canOccupyPoint(this.x, nudgeY, this.radius)) {
            this.y = nudgeY;
          }
        }
        this.vx = 0;
      }
    }

    if (Math.abs(this.vy) > 0.0001) {
      const ny = this.y + this.vy * dt;
      if (canOccupyPoint(this.x, ny, this.radius)) {
        this.y = ny;
      } else {
        const tileCenterX = Math.floor(this.x) + 0.5;
        const diffX = tileCenterX - this.x;
        if (Math.abs(diffX) > 0.02 && Math.abs(diffX) < 0.42) {
          const nudgeX = this.x + Math.sign(diffX) * Math.min(Math.abs(diffX), speed * dt * 0.85);
          if (canOccupyPoint(nudgeX, this.y, this.radius)) {
            this.x = nudgeX;
          }
        }
        this.vy = 0;
      }
    }

    const movingSpeed = Math.hypot(this.vx, this.vy);
    if (movingSpeed > 0.15) {
      this.stepPhase += dt * (this.isRunning ? 14 : 9.5);
      this.trail.push({ x: this.x, y: this.y, life: 0.35 });
      if (this.trail.length > 14) this.trail.shift();
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }

    // Animation state transitions
    if (this.actionLockTimer > 0) {
      this.actionLockTimer = Math.max(0, this.actionLockTimer - dt);
    } else if (this.anim !== PLAYER_ANIMS.VICTORY) {
      if (movingSpeed > 0.2) {
        this.anim = this.isRunning ? PLAYER_ANIMS.RUN : PLAYER_ANIMS.WALK;
      } else {
        this.anim = PLAYER_ANIMS.IDLE;
      }
    }
  }
}
