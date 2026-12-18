# LLM NPC Demo

一个纯网页的像素风小游戏：**你流落到一座无人岛、刚刚醒来；岛上有一个比你早醒的 NPC**，
接入 DeepSeek 的它会观察你、有自己的生活、跟你对话、还能在对话中「编出设定」并固化成世界事实。

完整设计规格见 [`llm-npc-demo-spec.md`](./llm-npc-demo-spec.md)（**§12 是设计决策记录**，记录了踩过的坑和「为什么这么做」，重要）。

> 开发阶段采用**纯前端**：无后端/代理，LLM 直接由浏览器调用 DeepSeek，
> API key 放在前端配置 `js/llm-config.js`（已被 .gitignore 忽略，勿公开）。上线分享前再补代理。

## 运行

需要 Node.js 18+。本机系统 `node` 较旧（v6），推荐用 DSH 自带的 Node：

```bash
# 用 DSH 自带 Node
~/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node server.mjs

# 或安装了现代 Node（≥18）时
npm start
```

浏览器打开 <http://localhost:8080>。

## 操作

| 键 | 作用 |
|----|------|
| WASD / 方向键 | 移动 |
| 按住 Shift | 跑 |
| E | 捡起物品 / 靠近 NPC 时把物品给它 |
| Q | 放下手中物品 |
| T | 靠近 NPC 时搭话 |
| Esc | 结束对话 |

## 当前功能

- 无人岛海边：海（不可通行）、沙滩、椰树、礁石、破船残骸；5 种海岛物品（椰子/石子/贝壳/浮木/海藻）
- 玩家：移动（走/跑/停）、捡起/放下/给物品、主动搭话
- NPC 反射层（纯规则）：面向你 / 保持距离 / 你冲过去他会后退
- NPC 自主生活（DeepSeek）：`wander` 走动、`examine` 查看环境；关注由「意图」决定、威胁时强制注意你
- NPC 三声道表达：内心独白（💭）/ 自言自语（`嘀咕`）/ 对话（白色气泡），说话为打字机式
- 对话模式：T 发起，LLM 生成 3 个回复选项；NPC 提问时直接让你回答；话题聊完可自动结束
- 世界事实：NPC 对话里编的设定会固化，之后一直遵守；玩家也有独立的「对 NPC 的记忆」
- 「感知」按钮：实时查看喂给 LLM 的观察摘要 + NPC 记忆
- 「思考」开关 + 30 秒无操作自动暂停；「测试 LLM」按钮
- 破壁彩蛋：API 出错（如欠费 402）时 NPC 会直接说出来
- 会话日志 + 一键下载 JSON（用于复盘/固化）

## 目录结构

```
llm-npc-demo/
├── index.html          # 页面
├── style.css           # 样式
├── server.mjs          # 零依赖静态服务器
├── package.json
├── js/
│   ├── config.js       # 常量
│   ├── log.js          # 会话日志（纯数据）
│   ├── world.js        # 世界状态/碰撞/寻物（纯逻辑）
│   ├── facing.js       # 8 方向朝向
│   ├── player.js       # 玩家移动（纯逻辑）
│   ├── npc.js          # NPC：反射 + 意图 + 自主行动 + 打字机说话（纯逻辑）
│   ├── perception.js   # 感知层：世界状态摘要
│   ├── brain.js        # 自主模式：人设 + JSON 决策
│   ├── dialogue.js     # 对话模式：回合制交谈
│   ├── llm.js          # DeepSeek 调用（带超时）
│   ├── llm-config.js   # API key（gitignore）
│   ├── input.js        # 键盘输入
│   ├── render.js       # Canvas 渲染
│   └── main.js         # 装配 + 游戏循环 + 认知/对话调度
├── logs/               # 下载的会话日志（gitignore）
└── test/
    ├── smoke.mjs       # 纯逻辑冒烟测试
    └── decide-check.mjs # 手动端到端（真实调用 LLM）
```

## 测试

```bash
~/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node test/smoke.mjs
```

## 下一步（见 spec §11）

- 物品交互（持有 + 使用/组合，如石头砸椰子）——底层玩法，之后仔细设计
- 显著性唤醒（突然大声响 → 打断 NPC 关注）
- 上下文按相关性裁剪（若对话「串味」仍频繁）
- Phase 4 复盘：下载日志，固化有意思的行为、删重复的
- 公开分享前把 key 挪到后端代理


## 3D 风格验证页（手机可玩）

`world-3d.html` 是纯前端的 3D 色块风验证场景（Three.js r160，CDN 引入）：
- 桌面：WASD / 方向键移动，`P` 开关像素滤镜，`[` `]` 调整像素大小
- 手机：左下角虚拟摇杆移动（含触屏视口）；右上角像素滤镜开关 + 尺寸滑杆
- 海岸：海水真实涨落（swash）→ 白线在沙水交界；泡沫球随冲刷线生成；角色踩水会冒泡
- 焦散、湿沙、沙粒微面闪光、AO、轮廓冷光、调色、天空暖地平线等效果都在这个文件里

本地直接开 static server 后访问 `/world-3d.html` 即可。
GitHub Pages 部署后地址形如：`https://<用户名>.github.io/<仓库名>/world-3d.html`。
