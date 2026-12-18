// 极简 DeepSeek 调用（非流式），带超时。
import { DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, DEEPSEEK_MODEL } from './llm-config.js';

export async function chat(messages, options = {}) {
  const { timeout = 20000, ...bodyOpts } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages,
        stream: false,
        ...bodyOpts,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = new Error(`DeepSeek ${res.status}: ${text.slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('DeepSeek 请求超时');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
