// 对话模式：玩家与 NPC 的回合制交谈（独立于自主模式的 LLM 通道）。
import { chat } from './llm.js';
import { CHARACTER_PROMPT } from './brain.js';

const DIALOGUE_SYSTEM = `${CHARACTER_PROMPT}

现在玩家正在跟你面对面交谈。你要像真人一样回应他这句话，保持你的性格（谨慎、好奇、话不多但愿意开口）。
同时，想象一下玩家接下来可能会说的 3 句话，作为给他选择的可选回复（简短、口语、自然、年轻化，各不相同）。

只输出一个 JSON 对象：
{
  "npc": {
    "speech": "你对玩家说的话（可空字符串）",
    "internal_thought": "你此刻心里真实的想法（必填）",
    "memory_update": "你想记住的关于这次对话/玩家的一件事（可空字符串）"
  },
  "new_facts": ["这次对话中你「说出口并成立」的关于这个世界的设定，如：那艘船是被风暴打翻的；可空数组"],
  "end_conversation": false,
  "next_action": "……（如果你们已经约定好要一起去做某件事，就写下这件事；否则空字符串）",
  "player_options": ["玩家可选回复1", "可选回复2", "可选回复3"]
}
注意：
- player_options 是玩家接下来对 NPC 说的话（这些句子里出现的「你」指 NPC），不是你自己说的话。
- new_facts 是你确立的世界事实；一旦说出口就要一直遵守，不要自相矛盾。
- 【何时收尾】一个自然的交谈，会在你们「达成一致、准备去行动」时收尾，而不是没完没了地问下去。当你们已经商量好要一起做某件事（一起去某处、一起动手做什么）时：说一句「走吧 / 开始吧 / 就这么办」之类的话收尾，把 end_conversation 设为 true、player_options 留空、并在 next_action 里写下这件事。
- 如果只是普通闲聊结束（没达成行动约定），就只设 end_conversation=true、next_action 留空。
- 保持话题连贯：围绕当前正在聊的内容回应，不要突然引入之前提过、但当下无关的事（比如正在说椰子/椰汁，就别突然扯到淡水、雨水，除非对方先提起）。`;

function factsText(facts) {
  return facts && facts.length ? `\n已确立的世界事实：\n${facts.map((f) => `- ${f}`).join('\n')}` : '';
}

function knowledgeText(knowledge) {
  return knowledge && knowledge.length
    ? `\n玩家到目前为止从 NPC 那里听到的话：\n${knowledge.map((m) => `- NPC 说过：「${m}」`).join('\n')}`
    : '';
}

const OPTIONS_SYSTEM = `你是一个助手，正在为「玩家」这个角色生成可选的对白选项。
玩家是游戏里的另一个人（一个流落无人岛的落难者），不是你自己，也不是 NPC。
你要生成的是「玩家可能说出口的话」，用玩家的第一人称视角。
注意人称：玩家台词里的「我」指玩家、「你」指 NPC；上下文里 NPC 原话中的「我」是 NPC 自称，别混用。
选项要贴紧当前话题，不要突然引入当下没在聊的、无关的东西。
选项语气要口语、自然、年轻化，别端着、别像念稿子。`;

export async function openingOptions(ctx = {}) {
  const { summary = '', knowledge = [], facts = [], npcLast = '', recentDialogue = [] } = ctx;
  const lastText = npcLast ? `\nNPC 上次对你说的话：「${npcLast}」` : '';
  const recentText = recentDialogue.length
    ? `\n你们之前聊到：\n${recentDialogue.join('\n')}`
    : '';
  const user = `请生成 3 个玩家此刻最可能说的下一句话（简短、口语、自然、年轻化，各不相同）。

当前状况：
${summary || '（还不清楚）'}${lastText}${recentText}${knowledgeText(knowledge)}${factsText(facts)}

要求：
- 这 3 句是「玩家」对 NPC 说的话（玩家第一人称），不要写成 NPC 的话、不要复述 NPC 的发言。
- 由你判断这 3 句分别该是什么：接 NPC 刚说的话、回答/追问他的问题、另起一个新话题、或提议做点什么——哪种最自然就生成哪种，不必统一。
- 覆盖不同维度，别三条围着同一类东西打转。
- 基于玩家已知的信息，别问已经知道答案的事。
只输出 JSON：{"options": ["...", "...", "..."]}`;
  const data = await chat(
    [
      { role: 'system', content: OPTIONS_SYSTEM },
      { role: 'user', content: user },
    ],
    { response_format: { type: 'json_object' } }
  );
  const raw = data.choices?.[0]?.message?.content ?? '';
  const opts = (parseJson(raw).options || []).slice(0, 3);
  if (!opts.length) throw new Error(`开场选项生成失败: ${raw.slice(0, 120)}`);
  return opts;
}

export async function dialogueTurn(history, playerLine, worldFacts = []) {
  const transcript = history.length
    ? history.map((h) => `${h.role === 'npc' ? '你' : '玩家'}：「${h.content}」`).join('\n')
    : '（这是你们的第一句话）';
  const user = `这是到目前为止的对话：
${transcript}

玩家刚刚说：「${playerLine}」${factsText(worldFacts)}

请以你的身份回应这句话，并想象玩家接下来可能说的 3 句话。只输出 JSON。`;
  const data = await chat(
    [
      { role: 'system', content: DIALOGUE_SYSTEM },
      { role: 'user', content: user },
    ],
    { response_format: { type: 'json_object' } }
  );
  const raw = data.choices?.[0]?.message?.content ?? '';
  if (!raw || !raw.trim()) throw new Error('对话响应为空');
  const parsed = parseJson(raw);
  const npc = parsed.npc || {};
  const options = Array.isArray(parsed.player_options) ? parsed.player_options : [];
  const endConv = parsed.end_conversation === true;
  if (!endConv && !npc.speech && !npc.internal_thought && options.length === 0) {
    throw new Error(`对话响应无内容: ${raw.slice(0, 120)}`);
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
