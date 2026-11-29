# 一手数值库（reference/ → game-data.ts）

本站"比竞品准"的底气来源：游戏文件解包/官方资料的一手数值，经脚本提取为结构化 JSON，
再生成 TS 模块供计算器页与文章引用。写作规格书 §3 只消费这里的数据，不直接消费原始 dump。

## 目录约定

```
reference/
  data/            ← 结构化事实（facts.json 等，写作可直接引用）
  game-dump/       ← 游戏原始文件（Steam 构建/AssetRipper 导出，不进 git，大文件放 .gitignore）
  guides/          ← 14 份左右竞品文本（对标用，不 chain-link）
  scripts/         ← 提取脚本（extract_*.py，本游戏定制，UnityPy/AssetRipper 按引擎写）
```

## 管道（三步）

1. **提取**：`reference/scripts/extract_*.py` 读 `game-dump/` → 写 `reference/data/facts.json`
   （生物/武器/饵的数值表；schema 见下）。
2. **生成**：`python3 scripts/gen-game-data.py`（建站时按本游戏 facts 写，很短）→ `lib/game-data.ts`。
3. **消费**：计算器 `import { … } from '../../../lib/game-data'`；文章引用数值时标注"解包数据"，
   出处块链官方页（L11）。

## facts.json 最小 schema（示例）

```json
{
  "creatures": [{ "name": "Rat", "hp": 10, "worth": 5, "dmg": 1 }],
  "weapons": [{ "name": "Stick", "cost": 0, "ladder": [5, 8, 12], "upgrades": [0, 10, 25] }],
  "notes": ["worth: 0 = 任务物品，卖不出价值"]
}
```

## 铁律

- 提取脚本是本游戏定制（按引擎/打包格式写），**不要**试图做通用提取器。
- `facts.json` 是写作引用的唯一数值源；SPEC 勘误表（WRITING-SPEC §3）记录一切更正。
- `game-dump/` 永远不进 git（体积 + 版权双重原因）。
