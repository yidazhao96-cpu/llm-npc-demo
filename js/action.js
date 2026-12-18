// 共同行动的「结果生成」：调查/探索 → LLM 动态生成 + 固定惊喜池。
import { chat } from './llm.js';

// 「固定惊喜池」：作者有意埋的爆点，保证随机剧情里至少有设计好的惊喜兜底。
// 每条按 keywords 匹配玩家约定的行动；抽中后标记已用，避免重复触发。
const SURPRISES = [
  {
    id: 'note',
    keywords: ['船', '破船', '船骸', '船舱'],
    text: '船舱深处有一张被水泡烂的纸条，上面的字只剩半句能看清，像是有人来过又匆匆离开。',
    items: [{ name: '纸条', color: '#d8d0b8' }],
    facts: ['破船里有一张来路不明的纸条，说明岛上可能还有别人。'],
  },
  {
    id: 'radio',
    keywords: ['船', '破船', '船骸', '船舱'],
    text: '角落里有台用油布包着的无线电，电池没了，但机身看着还没坏。',
    items: [{ name: '无线电', color: '#6b7b8a' }],
    facts: ['破船里有一台没电池的无线电。'],
  },
  {
    id: 'footprints',
    keywords: ['沙滩', '海岸', '海边', '四周', '岛'],
    text: '沙子深处有一串不属于你们俩的脚印，一路通向岛的另一边。',
    items: [],
    facts: ['沙滩上有第三个人的脚印。'],
  },
  {
    id: 'fire',
    keywords: ['火', '柴', '木头', '营地'],
    text: '你们找到几块明显被烧过的石头，像是不久前有人在这儿生过火。',
    items: [{ name: '烧过的石头', color: '#5a5a5a' }],
    facts: ['岛上有人生过火，而且是不久前。'],
  },
];

const usedSurprises = new Set();

function pickSurprise(action) {
  const matched = SURPRISES.filter(
    (s) => s.keywords.some((k) => action.includes(k)) && !usedSurprises.has(s.id)
  );
  if (!matched.length) return null;
  const s = matched[Math.floor(Math.random() * matched.length)];
  usedSurprises.add(s.id);
  return s;
}

export async function resolveAction(action, ctx = {}) {
  const { facts = [], recentDialogue = [] } = ctx;
  const surprise = pickSurprise(action);
  const surpriseText = surprise
    ? `\n\n【这次行动必须包含下面这个「发现」，要自然写进叙述里】${surprise.text}\n（这个发现的物品和事实会另外处理，你不用在 found_items/new_facts 里重复列出，只需在 narrative 里自然提到它）`
    : '';
  const factsText = facts.length ? facts.map((f) => `- ${f}`).join('\n') : '（无）';
  const dialogueText = recentDialogue.length ? `\n你们刚才的对话：\n${recentDialogue.join('\n')}` : '';

  const prompt = `你们刚刚约定要一起做这件事：「${action}」。请生成这次行动的结果。

已确立的世界事实：
${factsText}${dialogueText}${surpriseText}

只输出 JSON：
{
  "narrative": "这次行动的简短叙述（一两句）",
  "npc_speech": "NPC 说的一句收尾/评论的话（口语、年轻化）",
  "found_items": [{"name":"额外发现的物品名","color":"#16进制颜色"}],
  "new_facts": ["这次行动额外确立的世界事实"]
}
要求：结果要呼应已确立的事实；${surprise ? '必须包含上面那个发现；' : ''}不要引入自相矛盾的东西，也不要重复发现已经知道的东西。`;

  const data = await chat([{ role: 'user', content: prompt }], {
    response_format: { type: 'json_object' },
  });
  const raw = data.choices?.[0]?.message?.content ?? '';
  const parsed = parseJson(raw);

  if (surprise) {
    parsed.found_items = [...(surprise.items || []), ...(parsed.found_items || [])];
    parsed.new_facts = [...(surprise.facts || []), ...(parsed.new_facts || [])];
  }
  return parsed;
}

function parseJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        /* ignore */
      }
    }
    return {};
  }
}
