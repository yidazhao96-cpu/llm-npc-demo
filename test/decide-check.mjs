// 手动端到端检查：真实调用 DeepSeek 的 decide()。需要网络 + 有效 key。
// 运行：node test/decide-check.mjs
import { decide } from '../js/brain.js';

try {
  const d = await decide(
    '你东北方约3格，慢慢走动，空着手。',
    ['这个玩家第一次出现，看起来没有敌意。']
  );
  console.log('DECIDE OK:');
  console.log(JSON.stringify(d, null, 2));
} catch (e) {
  console.log('DECIDE ERR:', e && e.message ? e.message : e);
  process.exitCode = 1;
}
