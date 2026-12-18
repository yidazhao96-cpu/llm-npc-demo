// 8 方向朝向计算（纯函数）
const FACING = [
  'right', 'down-right', 'down', 'down-left',
  'left', 'up-left', 'up', 'up-right',
];

export function facingFrom(dx, dy) {
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 360;
  return FACING[Math.round(deg / 45) % 8];
}
