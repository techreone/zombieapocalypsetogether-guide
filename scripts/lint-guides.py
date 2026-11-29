#!/usr/bin/env python3
"""内容站 Lint — 持续维护的页面质量自动检查
用法:
  python scripts/lint-guides.py               # 全站检查
  python scripts/lint-guides.py --game sample-game   # 单游戏（目录名）
  python scripts/lint-guides.py --fast        # 跳过 pHash 图片去重（更快）
  python scripts/lint-guides.py --fix-orphans # 列出死内链指向的缺失页

检查项（F=frontmatter/图片, L=链接/内容）:
  F01 frontmatter 必填字段完整 (title/mainKeyword/description/lastUpdated/date/img)
  F02 frontmatter img 指向的文件存在
  F03 每游戏内 frontmatter img 唯一（首页/游戏站展示图不重复）
  F04 正文图片引用 (![...](...)) 指向的文件存在
  F05 无 0 字节图片
  F06 每游戏图片 pHash 去重（--fast 跳过；相似距离 ≤8 视为重复）
  F07 正文含 CJK/中文标点（全站英文，LANGUAGE.md；CJK = [\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]）
  F08 frontmatter title/description 含 CJK 字符（全站英文，LANGUAGE.md）
  F09 frontmatter title 长度 >60 字符（Semrush title-too-long 门禁，2026-08-13 修复后防回归）
  F10 正文一级标题 # 数量 ≠1（Semrush Multiple-h1 门禁：正文 # 是全站唯一 H1 来源，数据页正文无 # 由模板 h1 承担）
  F11 frontmatter description 长度 >160 字符（Semrush meta 截断红线，2026-08-13 全站压缩后防回归）
  F12 frontmatter description 含未转义双引号（YAML 解析崩溃 → build 失败，2026-08-13 三篇事故后防回归）
  F13 正文词数 <600（谷歌薄内容判线；wiki 黄金线 600-2000，2026-08-13 全站扩写后防回归）
  F14 faq frontmatter 存在但正文无 FAQ 区（FAQPage schema 静默丢弃；2026-08-14 空答案事故防回归）
  F15 lastUpdated 日期格式非法（Article dateModified 依赖；兼容 YYYY-MM-DD 与 "August 12, 2026" 双格式）
  L12 frontmatter img 文件 >200KB（LCP 性能红线：展示图仅 ≤256px 显示，大图拖慢首屏）
  L13 正文图 >300KB（滚动加载慢；超限提示压缩，warning 级）
  L14 组件回归: LeftSidebar 游戏卡 img 缺 loading="lazy"（LCP 防回归：35 张 eager preload 曾拖垮 LCP 5.5s）
  L15 组件回归: GuideArticleView 缺 "More {Game} Guides" 卡片区（内链织网防回归，方向 D 产物）
  L01 底部 Related Guides 段落内链 ≥3（内链要够多）
  L02 正文内链 ≥3（正文胶囊 + [!guide] 决策卡；不计文末 [!next]/Related）
  L18 内链位置：开头（第一个 H2 前）≥1，前 70% ≥2，[!guide] 必须在前 70%
  L03 权威外链 ≥3（http(s) 链接，Steam/IGN/官方站等）
  L04 无死内链（/slug/guides/slug 指向的文件存在）
  L05 callout 视觉组件 ≥1（> [!tip/warning/critical/note]）
  L17 callout 必须带同行短标题（> [!tip] 标题；标题写下一行会被解析器当正文，标题丢失/重复）
  L06 正文图片 ≥1（每篇至少 1 张配图）
  L07 H1 包含 mainKeyword（一页一词）
  L08 FAQ 区块 ≥1 条（faq frontmatter 或正文 FAQ 章节）
  L09 无重复 slug / slug 为 kebab-case
  L10 侧边栏相关链接上限回归检查（组件须含 related.slice(0, 6)）
  L11 GEO 官方出处引用 ≥1（GEO/AI 搜索优化；> 引用块含官方链接，warning 级——存量不强制，新攻略必带）
"""
import sys, os, glob, re, csv, datetime

try:
    import yaml
except ImportError:  # CI 默认不装 PyYAML；缺失时跳过 YAML 语义检查，不阻塞 --fast
    yaml = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

REQUIRED_FM = ['title', 'mainKeyword', 'description', 'lastUpdated', 'date', 'img']
IMG_RE = re.compile(r'!\[[^\]]*\]\((/images/[^)]+)\)')
IMG_ALT_RE = re.compile(r'!\[([^\]]*)\]\((/images/[^)]+)\)')
GENERIC_ALT_WORDS = {'image', 'img', 'screenshot', 'photo', 'gameplay', 'pic', 'picture', 'figure'}
EXT_RE = re.compile(r'\((https?://[^)]+)\)')
INT_RE = re.compile(r"\]\((/guides/[a-z0-9\-./]+|/[a-z0-9\-.]+/guides/[a-z0-9\-./]+|/calculators/[a-z0-9\-./]+)\)")
CJK_RE = re.compile(r"[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]")  # 含中文标点（LANGUAGE.md §2）
CALL_RE = re.compile(r'> \[!(tip|warning|critical|note)')
EMOJI_RE = re.compile(r'[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]')
NEXT_BLOCK_RE = re.compile(r'^[ \t]*>[ \t]*\[!next\][^\n]*(?:\n[ \t]*>.*)*', re.M | re.I)
# 文末推荐模块都算“非正文”：Related / Next steps / Keep reading / Further reading / Sources。
END_SECTION_RE = re.compile(
    r'^##\s+(?:Related(?:\s+guides)?|Next\s+steps|Keep\s+reading|Further\s+reading|'
    r'Sources(?:\s+and\s+further\s+reading)?)\b.*$',
    re.M | re.I,
)
GUIDE_CARD_RE = re.compile(r'^>\s*\[!guide\]', re.M | re.I)

def strip_end_modules(text):
    """把文末 [!next] Bento 与 Related/Next steps/Keep reading/Sources 推荐模块替换成等长空格，保留字符偏移。"""
    text = re.sub(r'```.*?```', lambda m: ' ' * len(m.group(0)), text, flags=re.S)
    text = NEXT_BLOCK_RE.sub(lambda m: ' ' * len(m.group(0)), text)
    m = END_SECTION_RE.search(text)
    if m:
        text = text[:m.start()] + ' ' * (len(text) - m.start())
    return text

def frontmatter(text):
    """正则快速解析（值带引号）。
    需语义值时用 frontmatter_yaml()（yaml 解析，处理 \" 转义/多行）。"""
    m = re.match(r'^---\n(.*?)\n---', text, re.S)
    if not m: return {}
    fm = {}
    for line in m.group(1).split('\n'):
        mm = re.match(r'^([a-zA-Z]+):\s*(.*)$', line)
        if mm: fm[mm.group(1)] = mm.group(2).strip()
    return fm

def frontmatter_yaml(text):
    """YAML 语义解析 frontmatter；失败返回 (None, err)。"""
    m = re.match(r'^---\n(.*?)\n---', text, re.S)
    if not m: return {}, None
    if yaml is None:
        return {}, None
    try:
        return yaml.safe_load(m.group(1)) or {}, None
    except Exception as e:
        return None, str(e)

def find_guides(games=None):
    """单游戏布局：content/{game}/posts/*.mdx|md；draft:true 草稿跳过（与构建口径一致）"""
    files = []
    for f in sorted(glob.glob('content/*/posts/*.mdx') + glob.glob('content/*/posts/*.md')):
        game = os.path.normpath(f).split(os.sep)[1]
        if games and game not in games: continue
        text = open(f, encoding='utf-8').read()
        m = re.match(r'^---\n(.*?)\n---', text, re.S)
        if m and re.search(r'^draft:\s*true\s*$', m.group(1), re.M): continue
        files.append((game, f))
    return files

def slug_of(path):
    return re.sub(r'\.mdx?$', '', os.path.basename(path))

RULE_FIX = {
    'F01': '补齐 frontmatter 必填字段：title / mainKeyword / description / lastUpdated / date / img。',
    'F02': '把 frontmatter img 改成 public/ 下真实存在的图片路径。',
    'F04': '正文图片路径写错或文件缺失：放到 public/images/<game>/ 并改成 /images/<game>/...。',
    'F09': 'title 压到 60 字符以内：删掉冒号后的副标题，保留主关键词。',
    'F11': 'description 压到 160 字符以内：保留结论 + 一个具体数字。',
    'F12': 'frontmatter 引号转义坏了：内部双引号改单引号，反斜杠写成 \\\\。',
    'F13': '正文少于 600 词：补一段具体步骤、数值或对比，不要只加空话。',
    'L01': '文末 Related Guides 至少 3 条真 slug；不够时补相关页。',
    'L02': '正文至少 3 个内链：2 条散文胶囊 + 1 张 [!guide]；文末 [!next]/Related 不算。',
    'L18': '开头（第一个 H2 前）放 1 条；前 70% 至少 2 条；[!guide] 移到前 70%。',
    'L03': '补 3 条权威外链：Steam / 官方站 / 大媒体，不要用论坛凑数。',
    'L04': '死内链：改成真实存在的 slug，或删掉这条链接。',
    'L05': '补 1 个 callout：> [!tip] / [!note] / [!warning]，标题写在同一行。',
    'L06': '正文至少 1 张图：加 ![...](/images/<game>/...webp)，并写具体 alt。',
    'L07': 'H1 里补上 mainKeyword，保持一页一词。',
    'L08': '补 FAQ 区块（至少 1 条），与 frontmatter faq 对应。',
    'L11': '补 1 条官方出处：> Official source: [名称](https://...)。',
    'L16': '图片 alt 改成 3 个词以上的具体描述，别写 image/screenshot/photo。',
}

def rule_code(msg):
    m = re.match(r'^([A-Z]\d{2})\b', msg)
    return m.group(1) if m else ''

def main():
    args = sys.argv[1:]
    fast = '--fast' in args
    games = None
    if '--game' in args:
        games = [args[args.index('--game') + 1]]
    if '--fix-orphans' in args:
        orphans = check_dead_links()
        for o in orphans: print('  ', o)
        return

    guides = find_guides(games)
    errors, warnings = [], []
    per_game_imgs = {}
    img_hashes = {} if not fast else None
    all_guide_paths = {f for _, f in guides}
    all_slugs = {slug_of(f) for _, f in guides}

    for game, f in guides:
        base = os.path.basename(f)
        text = open(f, encoding='utf-8').read()
        fm = frontmatter(text)

        # F01 frontmatter 必填（SiteForge 契约：lastUpdated 与 date 二者其一即可）
        missing = [k for k in REQUIRED_FM if k not in fm]
        if 'date' in missing and 'lastUpdated' in fm:
            missing.remove('date')
        if missing: errors.append(f'F01 {game}/{base}: frontmatter 缺 {missing}')

        # F02 img 存在
        img = fm.get('img', '').strip('"')
        if img and not os.path.exists('public' + img):
            errors.append(f'F02 {game}/{base}: img 不存在 {img}')

        # F03 唯一性
        if img: per_game_imgs.setdefault(game, {}).setdefault(img, []).append(base)

        # F14 codes 形状（仅 codes 页）：非空数组，每条有 code + status ∈ active/expired，无重复码
        # 注：行解析 frontmatter() 读不出数组，用 frontmatter_yaml() 语义解析
        fm_y, _fm_err = frontmatter_yaml(text)
        codes = fm_y.get('codes') if isinstance(fm_y, dict) else None
        if codes is not None:
            if not isinstance(codes, list) or not codes:
                errors.append(f'F14 {game}/{base}: codes 必须是非空数组')
            else:
                seen_codes = set()
                for c in codes:
                    if not isinstance(c, dict) or not c.get('code'):
                        errors.append(f'F14 {game}/{base}: codes 条目缺 code')
                        continue
                    if c.get('code') in seen_codes:
                        errors.append(f'F14 {game}/{base}: codes 重复 {c.get("code")}')
                    seen_codes.add(c.get('code'))
                    if c.get('status') not in ('active', 'expired'):
                        errors.append(f'F14 {game}/{base}: {c.get("code")} status 只能是 active/expired')

        # F04 正文图存在
        for m in IMG_RE.finditer(text):
            p = 'public' + m.group(1)
            if not os.path.exists(p):
                errors.append(f'F04 {game}/{base}: 正文图不存在 {m.group(1)}')

        # F07 正文含 CJK（全站英文，LANGUAGE.md）
        body = text.split('---', 2)[2] if text.startswith('---') else text
        if CJK_RE.search(body):
            errors.append(f'F07 {game}/{base}: 正文含中文字符')

        # F08 frontmatter title/description 含 CJK
        for field in ('title', 'description'):
            val = fm.get(field, '')
            if CJK_RE.search(val):
                errors.append(f'F08 {game}/{base}: frontmatter {field} 含中文字符')

        # F09 frontmatter title ≤60 字符（Semrush title-too-long 防回归）
        title_val = (fm.get('title', '') or '').strip().strip('"')
        if len(title_val) > 60:
            errors.append(f'F09 {game}/{base}: title 长度 {len(title_val)} > 60（Semrush 阈值）')

        # F10 正文一级标题恰 1 个（全站唯一 H1 来源；数据页正文无 # 由模板 h1 承担）
        body = text.split('---', 2)[2] if text.startswith('---') else text
        n_h1 = len(re.findall(r'^# ', body, re.M))
        if n_h1 != 1:
            errors.append(f'F10 {game}/{base}: 正文一级标题 # 数量 {n_h1}（应为 1）')

        # F12 description YAML 安全（yaml 解析失败 → build 崩溃；裸双引号是主因）
        fm_y, yerr = frontmatter_yaml(text)
        if fm_y is None:
            errors.append(
                f'F12 {game}/{base}: frontmatter YAML 解析失败（{yerr[:60]}）→ build 崩溃——'
                f'检查引号转义：内部双引号改单引号（It\'s "down" → It\'s \'down\'），反斜杠用 \\\\')

        # F11 description ≤160（YAML 语义长度，2026-08-13 全站压缩后防回归）
        if fm_y is not None:
            desc_val = str(fm_y.get('description', '') or '')
            if len(desc_val) > 160:
                errors.append(
                    f'F11 {game}/{base}: description 长度 {len(desc_val)} > 160（SERP 截断损 CTR）——'
                    f'压缩到 150-160：保留游戏名+主关键词+核心答案（Yes/No/数字/平台），砍冗余修饰与尾部细节')

        # F13 正文词数 ≥600（谷歌薄内容判线；wiki 黄金线 600-2000）
        body = text.split('---', 2)[2] if text.startswith('---') else text
        n_words = len(re.findall(r'[A-Za-z0-9]+', body))
        if n_words < 600:
            errors.append(
                f'F13 {game}/{base}: 正文词数 {n_words} < 600（谷歌薄内容判线）——'
                f'扩写到 600-2000：补 How to Get/具体数值/对比/FAQ，多源验证不编造')

        # F14 faq frontmatter 存在 → 正文必须有 FAQ 区（extractFaq 能提取 → FAQPage schema 才有答案）
        # （2026-08-14 防回归：1076 篇 FAQ 空答案事故根因=frontmatter 有问句但正文无答案）
        if 'faq' in fm and not re.search(r'^#{2,3}\s+.*(?:\bfaq\b|frequently asked).*$', body, re.M | re.I):
            errors.append(
                f'F14 {game}/{base}: faq frontmatter 存在但正文无 FAQ 区（## FAQ / ## Frequently Asked Questions）——'
                f'补充 FAQ 区（**问句？** 答案。格式）或删除 faq frontmatter（否则 FAQPage schema 不渲染）')

        # F15 lastUpdated/date 日期格式（Article dateModified / OG modifiedTime 依赖）
        # 接受两种格式：%Y-%m-%d 与 %B %d, %Y（2026-08-14 实测 scrap-mechanic 系 76 篇用 ISO 格式）
        lu_val = (fm.get('lastUpdated', '') or '').strip().strip('"')
        if lu_val:
            lu_ok = False
            for fmt in ('%Y-%m-%d', '%B %d, %Y'):
                try:
                    datetime.datetime.strptime(lu_val, fmt)
                    lu_ok = True
                    break
                except ValueError:
                    pass
            if not lu_ok:
                errors.append(
                    f'F15 {game}/{base}: lastUpdated 格式无法解析 "{lu_val}"——'
                    f'须 YYYY-MM-DD 或 "August 12, 2026"（否则 Article.dateModified 静默缺失）')

        # L01 Related 内链 ≥3（同游戏攻略 ≤3 时降 warning）
        peer_total = len([x for x in all_guide_paths if x.startswith(f'content/{game}/')]) - 1
        rm = re.search(r'## Related\w*\n(.*?)(\n## |\n---|\Z)', text, re.S)
        fm_rel = re.search(r'^related:\s*\[(.*?)\]', text, re.M)
        n_fm_rel = len(re.findall(r'"([a-z0-9-]+)"', fm_rel.group(1))) if fm_rel else 0
        if rm:
            n_rel = len(re.findall(r'^[-*] \[.*?\]\(.*?\)$', rm.group(1), re.M))
        else:
            n_rel = n_fm_rel  # SiteForge 布局：Related 由 frontmatter related 渲染
        if n_rel < 3: (warnings if peer_total < 3 else errors).append(f'L01 {game}/{base}: Related 内链 {n_rel} < 3（frontmatter related 或正文 Related 段落）')

        # L02 正文内链 ≥3（正文胶囊 + [!guide] 决策卡；不计文末 [!next]/Related）
        body_scan = strip_end_modules(body)
        n_body_int = len(INT_RE.findall(body_scan))
        n_guide_cards = len(GUIDE_CARD_RE.findall(body_scan))
        n_body_surfaces = n_body_int + n_guide_cards
        n_total_int = n_body_int + n_fm_rel  # Related 区块由 frontmatter related 渲染
        if n_body_int < 2:
            errors.append(f'L02 {game}/{base}: 正文胶囊 {n_body_int} < 2（正文内链至少 3 个，其中胶囊 ≥2）')
        if n_body_surfaces < 3:
            errors.append(
                f'L02 {game}/{base}: 正文内链 {n_body_surfaces} < 3（胶囊 {n_body_int} + 决策卡 {n_guide_cards}；不计文末 [!next]/related）'
            )
        if n_total_int < 5: errors.append(f'L02 {game}/{base}: 内链总量 {n_total_int} < 5（正文 {n_body_int} + Related {n_fm_rel}）')

        # L18 内链位置（2026-11-17 收入向）：开头必须有，前 70% 至少 2 个，决策卡不能压在文末
        # 读者拿到答案就退出，堆在文末的内链带不来第二页阅读。
        first_h2 = re.search(r'^##\s+', body_scan, re.M)
        lead_end = first_h2.start() if first_h2 else int(len(body_scan) * 0.2)
        before70 = int(len(body_scan) * 0.7)
        points = [(m.start(), 'prose') for m in INT_RE.finditer(body_scan)]
        points += [(m.start(), 'guide') for m in GUIDE_CARD_RE.finditer(body_scan)]
        points.sort()
        lead_n = sum(1 for i, _ in points if i < lead_end)
        early_n = sum(1 for i, _ in points if i < before70)
        guide_early = any(kind == 'guide' and i < before70 for i, kind in points)
        pos = ','.join(f'{round(i / max(1, len(body_scan)) * 100)}%' for i, _ in points)
        if lead_n < 1:
            errors.append(f'L18 {game}/{base}: 开头（第一个 H2 前）没有内链——在 Quick answer/导语里放 1 条')
        if early_n < 2:
            errors.append(f'L18 {game}/{base}: 前 70% 正文内链 {early_n} < 2（位置 {pos or "none"}）——内链堆在文末，读者看不到')
        if n_guide_cards and not guide_early:
            errors.append(f'L18 {game}/{base}: [!guide] 决策卡在 70% 之后——移到前文决策段落之后（位置 {pos}）')

        # L03 外链 ≥3
        n_ext = len(EXT_RE.findall(text))
        if n_ext < 3: errors.append(f'L03 {game}/{base}: 外链 {n_ext} < 3')

        # L05 callout ≥1
        n_call = len(CALL_RE.findall(text))
        if n_call < 1: errors.append(f'L05 {game}/{base}: 无 callout 视觉组件')

        # L17 callout 同行短标题（防 2026-09-30 active-matter 站 30 个 callout 标题/正文重复的回归：
        # 解析器 lib/posts.ts rehypeCallout 的标题只取 [!type] 同一行；标题空着写在下一行，
        # 轻则标题丢失，重则旧版 \s* 把整句正文误抓成标题渲染两遍）
        for _i, _ln in enumerate(text.split('\n'), 1):
            if re.match(r'^>\s*\[!(?:tip|warning|critical|note)\][ \t]*$', _ln, re.I):
                errors.append(f'L17 {game}/{base}:{_i}: callout 缺同行短标题 → 改成 `> [!tip] 短标题`，正文放下一行（标题只认同一行）')

        # L06 正文图 ≥1（frontmatter img 不算）
        n_img = len(IMG_RE.findall(text))
        if n_img < 1: errors.append(f'L06 {game}/{base}: 正文无配图')

        # L07 H1 含主词
        mkw = fm.get('mainKeyword', '').strip('"').lower()
        h1 = re.search(r'^# (.+)$', text, re.M)
        if mkw and h1 and mkw not in h1.group(1).lower():
            warnings.append(f'L07 {game}/{base}: H1 未含主词 "{mkw}"')

        # L08 FAQ
        if 'faq' not in fm and '## Frequently Asked' not in text and '## FAQ' not in text:
            warnings.append(f'L08 {game}/{base}: 无 FAQ 区块')

        # L09 slug 规范
        if not re.match(r'^[a-z0-9]+(-[a-z0-9]+\.?\d*)*\.mdx?$', base):
            errors.append(f'L09 {game}/{base}: slug 非 kebab-case')

        # L11 GEO 出处块（warning 级：新攻略必带，存量不强制）
        # 官方 / 实测 / 社区 / 推断四类 source 块都算；实测可以没有 URL。
        geo_refs = re.findall(
            r'^>\s*(?:Official|Tested|Community|Inference)\s+source:', body, re.M | re.I
        )
        if not geo_refs:
            warnings.append(
                f'L11 {game}/{base}: 无出处块（> Official/Tested/Community/Inference source: ...）'
            )

        # L12 frontmatter img >200KB（LCP 性能红线：展示图 ≤256px 显示）
        img_path = (fm.get('img', '') or '').strip().strip('"')
        if img_path and os.path.exists('public' + img_path):
            sz = os.path.getsize('public' + img_path)
            if sz > 200 * 1024:
                errors.append(
                    f'L12 {game}/{base}: 展示图 {sz//1024}KB > 200KB（LCP 红线）——'
                    f'运行 node scripts/optimize-images.mjs 或 magick resize 1024 q72 压缩')

        # L13 正文图 >300KB（warning 级：滚动加载慢）
        for m in IMG_RE.finditer(text):
            p = 'public' + m.group(1)
            if os.path.exists(p) and os.path.getsize(p) > 300 * 1024:
                warnings.append(
                    f'L13 {game}/{base}: 正文图 {m.group(1)} {os.path.getsize(p)//1024}KB > 300KB——'
                    f'运行 node scripts/optimize-images.mjs 压缩')

        # L16 Image Alt 泛词与极短 Alt 拦截（Image SEO 拦截）
        for m in IMG_ALT_RE.finditer(text):
            raw_alt = m.group(1).strip()
            src = m.group(2).strip()
            clean_alt = re.sub(r'#\w+$', '', raw_alt).strip()
            words = re.findall(r"[A-Za-z0-9\'-]+", clean_alt)
            words_lower = [w.lower() for w in words]
            word_cnt = len(words)
            if len(clean_alt) == 0 or word_cnt == 0:
                errors.append(
                    f'L16 {game}/{base}: 正文图 "{src}" Alt 留空 —— '
                    f'补充有效描述语义 (≥3 词，如 "Player exploring desert biome in Rust")')
            elif word_cnt < 3:
                gen_match = [w for w in words_lower if w in GENERIC_ALT_WORDS]
                if gen_match:
                    errors.append(
                        f'L16 {game}/{base}: 正文图 "{src}" Alt "{raw_alt}" 含泛词 ({gen_match[0]}) 且词数 {word_cnt} < 3 —— '
                        f'补充有效描述语义 (≥3 词，禁止空/极短/单泛词如 image/screenshot/gameplay)')
                else:
                    errors.append(
                        f'L16 {game}/{base}: 正文图 "{src}" Alt "{raw_alt}" 词数 {word_cnt} < 3 —— '
                        f'补充有效描述语义 (≥3 词，禁止极短 Alt)')
            elif all(w in GENERIC_ALT_WORDS for w in words_lower):
                errors.append(
                    f'L16 {game}/{base}: 正文图 "{src}" Alt "{raw_alt}" 全为泛词 —— '
                    f'补充有效描述语义 (≥3 词)')

    # F03 汇总
    for game, d in per_game_imgs.items():
        for img, files in d.items():
            if len(files) > 1:
                errors.append(f'F03 {game}: 展示图重复 {img} ← {len(files)} 篇')

    # L09 重复 slug
    seen = {}
    for _, f in guides:
        s = slug_of(f)
        seen.setdefault(s, []).append(f)
    for s, fs in seen.items():
        if len(fs) > 1: errors.append(f'L09 重复 slug: {s}')

    # L04 死内链（兼容 /guides/{slug} → content/{topic}/posts/{slug}.mdx）
    def resolve_internal(topic, slug):
        for cand in (f'content/{topic}/posts/{slug}.mdx', f'content/{topic}/posts/{slug}.md',
                     f'content/{topic}/guides/{slug}.md'):
            if os.path.exists(cand): return cand
        return None
    for game, f in guides:
        text = open(f, encoding='utf-8').read()
        for m in INT_RE.finditer(text):
            path = m.group(1)
            parts = path.strip('/').split('/')
            if parts and parts[0] == 'calculators':
                if not os.path.isdir(f'app/calculators/{parts[1] if len(parts) > 1 else ""}'):
                    errors.append(f'L04 {os.path.basename(f)}: 死内链 {path}')
                continue
            if parts and parts[0] in ('guides', 'posts'):
                # 本站无 topic 前缀：/guides/{slug} → content/{game}/posts/{slug}.mdx
                if not resolve_internal(game, parts[1] if len(parts) > 1 else ''):
                    errors.append(f'L04 {os.path.basename(f)}: 死内链 {path}')
                continue
            if len(parts) == 3 and parts[1] in ('guides', 'posts'):
                if not resolve_internal(parts[0], parts[2]):
                    errors.append(f'L04 {os.path.basename(f)}: 死内链 {path}')
            elif len(parts) == 2:  # /topic/guides 或 /topic/{slug}
                if parts[1] in ('guides', 'posts'):
                    continue
                if not resolve_internal(parts[0], parts[1]):
                    errors.append(f'L04 {os.path.basename(f)}: 死内链 {path}')

    # F05 0 字节图片
    for p in glob.glob('public/images/*/*.webp') + glob.glob('public/images/*/*.jpg'):
        if os.path.getsize(p) == 0:
            errors.append(f'F05 0 字节图片: {p}')

    # F06 pHash 去重（全站每游戏内；依赖 Pillow/imagehash，缺失时跳过而非崩溃）
    if not fast:
        try:
            from PIL import Image
            import imagehash
        except ImportError:
            warnings.append('F06 跳过：未安装 Pillow/imagehash（--fast 本来就会跳过）')
        else:
            for gdir in sorted(glob.glob('public/images/*')):
                if not os.path.isdir(gdir): continue
                imgs = sorted(glob.glob(f'{gdir}/*.webp') + glob.glob(f'{gdir}/*.jpg'))
                if len(imgs) < 2: continue
                hs = []
                for p in imgs:
                    try: hs.append((p, imagehash.phash(Image.open(p).convert('RGB'))))
                    except Exception: pass
                for i in range(len(hs)):
                    for j in range(i + 1, len(hs)):
                        if hs[i][1] - hs[j][1] <= 8:
                            errors.append(f'F06 图片重复(距离{hs[i][1]-hs[j][1]}): {os.path.basename(hs[i][0])} ≈ {os.path.basename(hs[j][0])}')

    # L10/L15 侧边栏回归检查（本仓组件名为 PostArticleView；缺失则跳过而非崩溃）
    comp_path = next((p for p in ('components/PostArticleView.tsx', 'components/GuideArticleView.tsx')
                      if os.path.exists(p)), None)
    comp = open(comp_path, encoding='utf-8').read() if comp_path else ''
    # V2.1 模板把 Related 卡片移到 lib/posts.ts（frontmatter related → 自动 [!next]），
    # PostArticleView 不再承担 6/8 卡渲染；对 2.1.x 检查实际承载文件。
    posts_lib = open('lib/posts.ts', encoding='utf-8').read() if os.path.exists('lib/posts.ts') else ''
    v21_related = 'relatedWithMeta' in posts_lib
    if comp and not v21_related and 'related.slice(0, 6)' not in comp:
        errors.append(f'L10 组件回归: {os.path.basename(comp_path)} 侧边栏未限制 related.slice(0, 6)')

    # L14 组件回归: LeftSidebar 游戏卡 img loading="lazy"（LCP 防回归）
    sidebar = open('components/LeftSidebar.tsx', encoding='utf-8').read()
    if 'loading="lazy"' not in sidebar:
        errors.append(
            'L14 组件回归: LeftSidebar 游戏卡 img 缺 loading="lazy"（LCP 防回归：35 张 eager preload 曾拖垮 LCP 5.5s）——'
            '给 <img> 加 loading="lazy" decoding="async"')

    # L15 组件回归: 文章视图 "More {Game} Guides" 卡片（内链织网防回归）
    if comp and not v21_related and ('More ' not in comp or 'related.slice(6, 14)' not in comp):
        errors.append(
            f'L15 组件回归: {os.path.basename(comp_path)} 缺 "More {{Game}} Guides" 卡片区（内链织网防回归）——'
            '保留 related.slice(6, 14) 卡片渲染（8 卡网格带摘要）')

    print(f'检查 {len(guides)} 篇攻略')
    if errors:
        print(f'\n❌ {len(errors)} 个错误:')
        for e in sorted(set(errors)): print('  ', e)
        hits = []
        for e in errors:
            code = rule_code(e)
            if code and code not in hits:
                hits.append(code)
        if hits:
            print('\n🔧 按规则修复建议:')
            for code in hits:
                print(f'  {code}: {RULE_FIX.get(code, "见 docs/WRITING-PIPELINE.md 对应规则。")}')
            if 'L02' in hits or 'L18' in hits:
                print('  L02/L18 可先跑自动补链（默认写入，先加 --dry-run 预览）:')
                print('    python scripts/fix-guide-links.py --game <game-slug> --dry-run')
    else:
        print('\n✅ 0 错误')
    if warnings:
        print(f'\n⚠️ {len(warnings)} 个警告:')
        for w in sorted(set(warnings)): print('  ', w)
    sys.exit(1 if errors else 0)

if __name__ == '__main__':
    main()
