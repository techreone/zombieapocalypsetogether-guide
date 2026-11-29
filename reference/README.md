# reference/ — 游戏事实源

一手数值与对标材料的存放处（不进构建）。管道与 schema 见 `docs/reference-data.md`。

- `data/`：结构化事实 JSON（`sample-facts.json` 是格式示例，建站时替换为本游戏的 `facts.json`）。
- `game-dump/`：游戏原始文件（git 忽略，见根 `.gitignore`）。
- `guides/`：竞品文本（对标用，不给外链）。
- `scripts/`：本游戏定制的提取脚本。
