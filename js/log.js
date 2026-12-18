// 会话事件日志（纯数据，无 DOM 依赖）
const events = [];

function now() {
  return (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
}

export function resetLog() {
  events.length = 0;
}

export function record(type, data = {}) {
  events.push({ type, ...data, at: Math.round(now()) });
}

export function getEvents() {
  return events.slice();
}

export function serialize() {
  return JSON.stringify(
    { version: 1, generatedAt: new Date().toISOString(), events },
    null,
    2
  );
}
