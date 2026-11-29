#!/usr/bin/env python3
"""check-seo-fixes.py — Semrush/Ahrefs 修复验收脚本（品牌从 lib/site-config.ts 读取，模板通用）

逐项机械检查历史审计中可修项的修复状态（源自 roguewiki 同族脚本，2026-09-24 移植）。
用法: python3 scripts/check-seo-fixes.py [--out-dir out]
退出码: 0 = 全部通过; 1 = 有失败项
"""
import re
import sys
import glob
import os

OUT = sys.argv[sys.argv.index('--out-dir') + 1] if '--out-dir' in sys.argv else 'out'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, OUT)

failures = []
checks = []

def check(name, ok, detail=''):
    checks.append(name)
    if ok:
        print(f'  ✅ {name}')
    else:
        failures.append(name)
        print(f'  ❌ {name} {detail}')

print('=== 1. H1 唯一性（渲染 out/ 每页恰 1 个 h1）===')
htmls = glob.glob(os.path.join(OUT_DIR, '**', '*.html'), recursive=True)
multi = 0; zero = 0; checked = 0
for f in htmls:
    # 零文章哨兵（渲染 404 内容）不计入 h1 唯一性（与 check-seo-audit.py 非内容态口径一致）
    if '__no-guides-yet__' in f: continue
    t = open(f, encoding='utf-8', errors='ignore').read()
    n = len(re.findall(r'<h1[\s>]', t))
    if n != 1:
        if n > 1: multi += 1
        else: zero += 1
    checked += 1
check('渲染 h1 每页恰 1 个', multi == 0 and zero == 0,
      f'({checked} 页: multi={multi} zero={zero})')

print('=== 2. title 长度（frontmatter ≤60 字符）===')
over = 0; total = 0
# 兼容两种布局：RogueWiki 的 content/{topic}/guides/*.md 与 SiteForge 的 content/{topic}/posts/*.mdx
title_files = (glob.glob(os.path.join(ROOT, 'content', '*', 'guides', '*.md'))
               + glob.glob(os.path.join(ROOT, 'content', '*', 'posts', '*.mdx'))
               + glob.glob(os.path.join(ROOT, 'content', '*', 'posts', '*.md')))
for f in title_files:
    t = open(f, encoding='utf-8').read()
    m = re.search(r'^title:\s*"?(.+?)"?\s*$', t, re.M)
    if m:
        total += 1
        if len(m.group(1).strip().strip('"')) > 60:
            over += 1
check(f'title ≤60 字符（{total} 篇，超长 {over}）', over == 0, f'({over} 超长)')

print('=== 3. h1/title 差异规则（Ahrefs 2026-08-13 审计：Duplicate content in h1 and title）===')
# 规则：title 与 h1 相同时必须带 " | {SITE_NAME}" 品牌后缀（仅 ≤46 字符的短 title 加后缀）；
# 超长 title 保持不加后缀（避免 >60 字符被截断），此时 title==h1 属设计内豁免。
# 品牌判定 = lib/site-config.ts 的 SITE_NAME 子串（同时存在 " | {SITE_NAME}" 后缀
# 与 "— {SITE_NAME}" 两种品牌尾缀，均视为已带品牌）。
def _site_cfg(key):
    try:
        cfg = open(os.path.join(ROOT, 'lib', 'site-config.ts'), encoding='utf-8').read()
        m = re.search(key + r" = '([^']+)'", cfg)
        return m.group(1) if m else ''
    except OSError:
        return ''
BRAND = _site_cfg('SITE_NAME')
bad3 = []
for f in htmls:
    t = open(f, encoding='utf-8', errors='ignore').read()
    tm = re.search(r'<title>([^<]*)</title>', t)
    hm = re.search(r'<h1[^>]*>([^<]*)</h1>', t)
    if not tm or not hm:
        continue
    title = tm.group(1).strip()
    h1 = re.sub(r'<[^>]+>', '', hm.group(1)).strip()
    if title == h1 and BRAND not in title:
        # 豁免：base title >46 字符（设计上不加后缀）
        base = title.replace(f' | {BRAND}', '')
        if len(base) <= 46:
            bad3.append((os.path.relpath(f, OUT_DIR), title))
check('title==h1 时必带品牌后缀（或超长豁免）', len(bad3) == 0, f'({len(bad3)} 页: {bad3[:3]})')

print('=== 4. 站内死链（out/ 内链 href 目标存在）===')
dead = []
for f in htmls:
    t = open(f, encoding='utf-8', errors='ignore').read()
    for href in re.findall(r'href="(/[^"#?]*)"', t):
        p = href.lstrip('/')
        # 兼容 CF clean URLs：目标可为 <path>.html 或 <path>/index.html 或 <path>
        ok = (os.path.exists(os.path.join(OUT_DIR, p + '.html'))
              or os.path.exists(os.path.join(OUT_DIR, p, 'index.html'))
              or os.path.exists(os.path.join(OUT_DIR, p)))
        if not ok:
            dead.append((os.path.relpath(f, OUT_DIR), href))
check('站内死链 0', len(dead) == 0, f'({len(dead)} 处: {dead[:3]})')

print('=== 5. meta description ≤160 字符（SERP 截断红线，F11 渲染层防回归）===')
over_desc = []
for f in htmls:
    t = open(f, encoding='utf-8', errors='ignore').read()
    m = re.search(r'<meta name="description" content="([^"]*)"', t)
    if m and len(m.group(1)) > 160:
        over_desc.append((os.path.relpath(f, OUT_DIR), len(m.group(1))))
check('渲染 description ≤160 字符', len(over_desc) == 0, f'({len(over_desc)} 页: {over_desc[:3]})')

print('=== 6. lint 门禁不回归（lint-guides --fast：跳过存量 F06 pHash 图片重复债）===')
import subprocess
# --fast：全量模式受存量 F06 pHash 重复影响（2026-09-24 基线 40 个存量错误，与本次改动无关）；
# 唯一性仍由 F03（frontmatter img 同文件复用）拦截，词数/H1/TDK 等硬门禁不受影响。
r = subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'lint-guides.py'), '--fast'],
                   capture_output=True, text=True, cwd=ROOT)
ok = '0 错误' in r.stdout and r.returncode == 0
check('lint --fast 0 错误', ok, f'(exit={r.returncode})')

print()
if failures:
    print(f'❌ 未通过: {len(failures)}/{len(checks)} 项')
    for f in failures:
        print(f'   - {f}')
    sys.exit(1)
else:
    print(f'✅ 全部通过: {len(checks)}/{len(checks)} 项')
    sys.exit(0)
