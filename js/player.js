// 玩家：移动 + 碰撞 + 朝向（无 DOM 依赖）
import { PLAYER_WALK_SPEED, PLAYER_RUN_SPEED, PLAYER_SIZE } from './config.js';
import { isBlocked } from './world.js';
import { facingFrom } from './facing.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 'down';
    this.item = null;       // 手中物品（对象引用）
    this.moving = false;
    this.running = false;
  }

  // input: { up, down, left, right, run }
  update(input, dt) {
    const speed = input.run ? PLAYER_RUN_SPEED : PLAYER_WALK_SPEED;
    let dx = 0;
    let dy = 0;
    if (input.up) dy -= 1;
    if (input.down) dy += 1;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;

    const len = Math.hypot(dx, dy);
    this.moving = len > 0;
    this.running = this.moving && input.run;
    if (!this.moving) {
      this.vx = 0;
      this.vy = 0;
      return;
    }

    dx /= len;
    dy /= len;
    this.vx = dx * speed;
    this.vy = dy * speed;
    this.facing = facingFrom(dx, dy);

    // 分轴移动 + 碰撞回退
    this.x += dx * speed * dt;
    if (isBlocked(this.rect())) this.x -= dx * speed * dt;
    this.y += dy * speed * dt;
    if (isBlocked(this.rect())) this.y -= dy * speed * dt;
  }

  rect() {
    const s = PLAYER_SIZE;
    return { x: this.x - s / 2, y: this.y - s / 2, w: s, h: s };
  }
}
