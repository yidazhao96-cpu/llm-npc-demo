// 全局常量（无 DOM 依赖，可被 Node 测试直接引用）
export const TILE = 32;             // 每个瓦片像素
export const COLS = 24;             // 地图宽（瓦片）
export const ROWS = 15;             // 地图高（瓦片）
export const WIDTH = COLS * TILE;   // 768
export const HEIGHT = ROWS * TILE;  // 480
export const SEA_ROWS = 3;          // 顶部几行为海（不可通行）

export const PLAYER_SIZE = 22;      // 玩家/NPC 精灵边长
export const PLAYER_WALK_SPEED = 110;  // 像素/秒
export const PLAYER_RUN_SPEED = 210;   // 像素/秒
export const INTERACT_RANGE = 44;      // 「附近」判定距离（像素）

// NPC 反射层（Phase 1）
export const NPC_NOTICE_RADIUS = 6 * TILE;       // 注意到/面向玩家的距离
export const NPC_PERSONAL_SPACE = 3 * TILE;      // 被冲刺靠近时开始后退的距离
export const NPC_MIN_GAP = 28;                   // 维持的最小间距（像素）
export const NPC_RETREAT_SPEED = 80;             // 慢速后退（靠太近）
export const NPC_FLEE_SPEED = 150;               // 快速后退（被冲刺）
export const NPC_RUSH_APPROACH_SPEED = 80;       // 视为「冲过来」的接近速度阈值
export const NPC_INTENT_SPEED = 45;             // 认知意图驱动的缓慢移动速度
export const NPC_WANDER_SPEED = 35;             // 自主行动（wander/examine）的慢步速度
