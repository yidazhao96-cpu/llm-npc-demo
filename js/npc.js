// NPC：反射层（Phase 1）+ 认知意图（Phase 2）+ 自主行动（wander/examine）。
// 无 DOM、无 LLM 调用。
import {
  PLAYER_SIZE,
  TILE,
  NPC_PERSONAL_SPACE,
  NPC_MIN_GAP,
  NPC_RETREAT_SPEED,
  NPC_FLEE_SPEED,
  NPC_RUSH_APPROACH_SPEED,
  NPC_INTENT_SPEED,
  NPC_WANDER_SPEED,
} from './config.js';
import { isBlocked } from './world.js';
import { facingFrom } from './facing.js';

export const NPC_MODE = { IDLE: 'idle', WATCH: 'watch', RETREAT: 'retreat' };

export class Npc {
  constructor(x, y, name = '陌生人') {
    this.x = x;
    this.y = y;
    this.name = name;
    this.facing = 'down';
    this.mode = NPC_MODE.IDLE;
    this.received = [];
    this.memory = [];
    this.lastThought = '';
    this.speech = '';
    this.action = '';
    this.mutter = '';
    this.thinking = false;
    this.desiredDistance = null; // 认知意图期望的与玩家距离（像素）；null = 无
    this.ownTarget = null;       // 自己的事：要去的目的地（wander/examine）
    this.currentActivity = '在空地里站着'; // 自己正在做什么（用于自我连续性）
    this.focus = 'self';                    // 关注谁：'player' | 'self'（由 LLM 的 intent 决定）
    this.speechFull = '';
    this.speechStart = 0;
    this.speechDuration = 0;
    this.speechClearAt = 0;
    this.mutterFull = '';
    this.mutterStart = 0;
    this.mutterDuration = 0;
    this.mutterClearAt = 0;
  }

  update(player, dt) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : 0;

    // 紧急反射（本地即时）：被冲 / 贴太近 → 后退并面向玩家，无论当前关注谁
    const pvx = player.vx || 0;
    const pvy = player.vy || 0;
    const approach = -(pvx * nx + pvy * ny);
    const rushing = player.running && approach > NPC_RUSH_APPROACH_SPEED;
    const gapTrigger = this.mode === NPC_MODE.RETREAT ? NPC_MIN_GAP + 22 : NPC_MIN_GAP; // 滞后，避免在边界来回抖
    const emergency = dist < gapTrigger || (rushing && dist < NPC_PERSONAL_SPACE);

    if (emergency) {
      this.mode = NPC_MODE.RETREAT;
      this.facing = facingFrom(nx, ny);
    } else if (this.focus === 'player') {
      this.mode = NPC_MODE.WATCH;
      this.facing = facingFrom(nx, ny); // 视线追踪玩家
    } else {
      this.mode = NPC_MODE.IDLE;
      // 自己的事：wander / examine
      if (this.ownTarget) {
        const tdx = this.ownTarget.x - this.x;
        const tdy = this.ownTarget.y - this.y;
        const td = Math.hypot(tdx, tdy);
        if (td > 6) {
          this.facing = facingFrom(tdx / td, tdy / td);
          this.moveBy(tdx / td, tdy / td, NPC_WANDER_SPEED, dt);
        } else {
          this.ownTarget = null; // 到达
        }
      }
    }

    // 移动执行
    if (this.mode === NPC_MODE.RETREAT) {
      const speed = rushing ? NPC_FLEE_SPEED : NPC_RETREAT_SPEED;
      this.moveBy(-nx, -ny, speed, dt);
    } else if (this.mode === NPC_MODE.WATCH && typeof this.desiredDistance === 'number') {
      const diff = dist - this.desiredDistance;
      if (Math.abs(diff) > 0.35 * TILE) {
        const dir = diff > 0 ? 1 : -1; // 太远→靠近；太近→远离
        this.moveBy(nx * dir, ny * dir, NPC_INTENT_SPEED, dt);
      }
    }
  }

  moveBy(dx, dy, speed, dt) {
    this.x += dx * speed * dt;
    if (isBlocked(this.rect())) this.x -= dx * speed * dt;
    this.y += dy * speed * dt;
    if (isBlocked(this.rect())) this.y -= dy * speed * dt;
  }

  // 打字机式说话（对玩家）
  startSpeech(text, now) {
    this.speechFull = text;
    this.speech = '';
    this.speechStart = now;
    this.speechDuration = Math.min(3000, Math.max(1000, text.length * 60));
    this.speechClearAt = 0;
  }

  tickSpeech(now) {
    if (!this.speechFull) return;
    if (this.speech !== this.speechFull) {
      const p = Math.min(1, (now - this.speechStart) / this.speechDuration);
      this.speech = this.speechFull.slice(0, Math.floor(this.speechFull.length * p));
      if (this.speech === this.speechFull) this.speechClearAt = now + 6000;
    } else if (now > this.speechClearAt) {
      this.speech = '';
      this.speechFull = '';
      this.speechClearAt = 0;
    }
  }

  // 打字机式自言自语（不对玩家）
  startMutter(text, now) {
    this.mutterFull = text;
    this.mutter = '';
    this.mutterStart = now;
    this.mutterDuration = Math.min(2600, Math.max(900, text.length * 55));
    this.mutterClearAt = 0;
  }

  tickMutter(now) {
    if (!this.mutterFull) return;
    if (this.mutter !== this.mutterFull) {
      const p = Math.min(1, (now - this.mutterStart) / this.mutterDuration);
      this.mutter = this.mutterFull.slice(0, Math.floor(this.mutterFull.length * p));
      if (this.mutter === this.mutterFull) this.mutterClearAt = now + 5000;
    } else if (now > this.mutterClearAt) {
      this.mutter = '';
      this.mutterFull = '';
      this.mutterClearAt = 0;
    }
  }

  rect() {
    const s = PLAYER_SIZE;
    return { x: this.x - s / 2, y: this.y - s / 2, w: s, h: s };
  }
}
