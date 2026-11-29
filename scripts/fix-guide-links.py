#!/usr/bin/env python3
"""自动补齐攻略正文内链（只补内链，不改正文观点）。

用法:
  python scripts/fix-guide-links.py --game 9-kings --dry-run
  python scripts/fix-guide-links.py --game 9-kings
  python scripts/fix-guide-links.py            # 全站

规则:
  - 正文至少 2 条散文内链 + 1 张 [!guide] 决策卡
  - 第一个 H2 前至少 1 条内链（开头）
  - 前 70% 至少 2 条内链
  - [!guide] 必须在前 70%，且不能指向自己
  - 文末 [!next] / Related / Sources 不计入

脚本只插入自然的过渡句，不删除原文；已有链接优先复用。
"""
import argparse
import glob
import os
import re
import sys

try:
    import yaml
except Exception:
    yaml = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, "scripts"))

NEXT_BLOCK_RE = re.compile(r'^[ \t]*>[ \t]*\[!next\][^\n]*(?:\n[ \t]*>.*)*', re.M | re.I)
END_SECTION_RE = re.compile(
    r'^##\s+(?:Related(?:\s+guides)?|Next\s+steps|Keep\s+reading|Further\s+reading|'
    r'Sources(?:\s+and\s+further\s+reading)?)\b.*$', re.M | re.I)
GUIDE_RE = re.compile(r'^>[ \t]*\[!guide\][ \t]*([^\n]*)', re.M | re.I)
PROSE_RE = re.compile(r'\]\(/(?:[a-z0-9\-]+/)?guides/([^)#?\s]+)\)')


def split_frontmatter(text):
    m = re.match(r'^---\r?\n(.*?)\r?\n---\r?\n?', text, re.S)
    if not m:
        return {}, text
    fm_text = m.group(1)
    body = text[m.end():]
    fm = {}
    if yaml:
        try:
            fm = yaml.safe_load(fm_text) or {}
        except Exception:
            fm = {}
    if not fm:
        for line in fm_text.splitlines():
            mm = re.match(r'^([A-Za-z]+):\s*(.*)$', line)
            if mm:
                fm[mm.group(1)] = mm.group(2).strip().strip('"\'')
    return fm, body


def split_blocks(text):
    """按空行切块，但保留 code fence 内部的空行。"""
    lines = text.splitlines()
    blocks, cur = [], []
    in_fence = False
    for line in lines:
        if line.strip().startswith('```'):
            in_fence = not in_fence
        if not in_fence and line.strip() == '':
            if cur:
                blocks.append('\n'.join(cur))
                cur = []
        else:
            cur.append(line)
    if cur:
        blocks.append('\n'.join(cur))
    return blocks


def is_guide(block):
    return re.match(r'^>[ \t]*\[!guide\]', block, re.I) is not None


def guide_target(block):
    m = re.match(r'^>[ \t]*\[!guide\][ \t]*([^\n]*)', block, re.I)
    if not m:
        return ''
    return m.group(1).strip().strip('"\'')


def set_guide_target(block, target):
    return re.sub(r'^([ \t]*>[ \t]*\[!guide\][ \t]*)[^\n]*', lambda m: m.group(1) + target, block, count=1, flags=re.I)


def prose_targets(block):
    return [m.group(1) for m in PROSE_RE.finditer(block)]


def is_prose_para(block):
    """可作为插入点的普通段落。"""
    s = block.strip()
    if not s: return False
    if s.startswith('#') or s.startswith('![') or s.startswith('>') or s.startswith('|'):
        return False
    if s.startswith('```') or s.startswith('- ') or s.startswith('* ') or s.startswith('1. '):
        return False
    return len(s) > 80 or (' ' in s and not s.startswith('**Quick answer'))


def rel_tokens(slug):
    stop = {'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'how', 'what', 'guide',
            'best', 'vs', 'all', 'your', 'you', 'is', 'are', 'on', 'with', 'from'}
    return {t for t in re.split(r'[^a-z0-9]+', slug.lower()) if t and t not in stop}


def anchor_for(target, fm):
    mkw = str(fm.get('mainKeyword', '') or '').strip().strip('"\'')
    title = str(fm.get('title', '') or '').strip().strip('"\'')
    if mkw and 3 <= len(mkw) <= 55:
        return mkw
    if title:
        t = title.split(':')[0].strip()
        if 3 <= len(t) <= 55:
            return t
    return target.replace('-', ' ')


def has_token(t, *tokens):
    """Match whole hyphen/underscore-delimited tokens so 'demo' does not hit 'demonic'."""
    for tok in tokens:
        if re.search(r'(^|[-_])' + re.escape(tok) + r'(?:s)?($|[-_])', t):
            return True
    return False


def lead_sentence(anchor, target):
    t = target.lower()
    if 'building' in t:
        return f'For a base that survives the first winter, the [{anchor}](/guides/{target}) page covers layouts and build order.'
    if 'map-editor' in t or 'level-editor' in t:
        return f'The [{anchor}](/guides/{target}) page covers the editor tools and how to publish a map.'
    if 'map-seeds' in t or has_token(t, 'seed'):
        return f'The [{anchor}](/guides/{target}) page lists seed codes and what each one changes.'
    if 'roadmap' in t:
        return f'The [{anchor}](/guides/{target}) page tracks the announced updates and what is confirmed.'
    if 'how-to-play' in t or has_token(t, 'beginner'):
        return f'If this is your first run, the [{anchor}](/guides/{target}) page covers the opening steps in order.'
    if has_token(t, 'walkthrough', 'story'):
        return f'The [{anchor}](/guides/{target}) page walks through every step in order if you want the full route first.'
    if has_token(t, 'build', 'loadout'):
        return f'For the strongest options, the [{anchor}](/guides/{target}) page compares the main builds side by side.'
    if has_token(t, 'tier'):
        return f'For the strongest options, the [{anchor}](/guides/{target}) page ranks the options and explains where each one lands.'
    if has_token(t, 'best'):
        return f'For the strongest options, the [{anchor}](/guides/{target}) page ranks the main choices and explains when each one wins.'
    if has_token(t, 'map', 'location', 'where'):
        return f'The [{anchor}](/guides/{target}) page has the exact locations if you are still hunting for them.'
    if 'achievement' in t:
        return f'The [{anchor}](/guides/{target}) page lists every unlock and the fastest route to 100%.'
    if has_token(t, 'money', 'economy', 'gold', 'profit'):
        return f'The [{anchor}](/guides/{target}) page explains the money side before you spend anything.'
    if has_token(t, 'tip', 'mistake'):
        return f'The [{anchor}](/guides/{target}) page covers the common mistakes that cost runs.'
    if 'document' in t or 'collect' in t:
        return f'The [{anchor}](/guides/{target}) page lists every file and collectible in order.'
    if has_token(t, 'secret', 'ending'):
        return f'The [{anchor}](/guides/{target}) page explains both routes without spoiling the middle.'
    if has_token(t, 'puzzle', 'code'):
        return f'The [{anchor}](/guides/{target}) page has the full solution and the code list.'
    if 'steam-deck' in t or 'performance' in t or 'system-requirements' in t:
        return f'The [{anchor}](/guides/{target}) page covers the settings that actually hold a stable frame rate.'
    if has_token(t, 'multiplayer', 'co-op', 'crossplay'):
        return f'The [{anchor}](/guides/{target}) page covers the co-op setup and the common connection fixes.'
    if has_token(t, 'demo', 'release', 'price', 'edition'):
        return f'The [{anchor}](/guides/{target}) page tracks the release, demo and edition details.'
    return f'For the wider picture, the [{anchor}](/guides/{target}) page is the best place to start.'


def mid_sentence(anchor, target):
    t = target.lower()
    if 'building' in t:
        return f'The [{anchor}](/guides/{target}) page covers layouts, room priorities and the build order.'
    if 'map-editor' in t or 'level-editor' in t:
        return f'The [{anchor}](/guides/{target}) page covers the editor tools and how to publish a map.'
    if 'map-seeds' in t or has_token(t, 'seed'):
        return f'The [{anchor}](/guides/{target}) page lists seed codes and what each one changes.'
    if 'roadmap' in t:
        return f'The [{anchor}](/guides/{target}) page tracks the announced updates and what is confirmed.'
    if has_token(t, 'map', 'location', 'where'):
        return f'The [{anchor}](/guides/{target}) page has the exact spots and route notes for this section.'
    if has_token(t, 'build', 'loadout'):
        return f'The [{anchor}](/guides/{target}) page has the full comparison if you want to check the alternatives.'
    if has_token(t, 'tier'):
        return f'The [{anchor}](/guides/{target}) page ranks the options and explains where each one lands.'
    if has_token(t, 'best'):
        return f'The [{anchor}](/guides/{target}) page ranks the strongest options and explains where each one fits.'
    if has_token(t, 'money', 'economy', 'gold', 'profit'):
        return f'The [{anchor}](/guides/{target}) page breaks down the numbers behind this trade-off.'
    if 'achievement' in t:
        return f'The [{anchor}](/guides/{target}) page has the full checklist and the missable ones.'
    if 'document' in t or 'collect' in t:
        return f'The [{anchor}](/guides/{target}) page lists every file and collectible in order.'
    if has_token(t, 'walkthrough'):
        return f'The [{anchor}](/guides/{target}) page covers the full route step by step.'
    if has_token(t, 'secret', 'ending'):
        return f'The [{anchor}](/guides/{target}) page explains both routes without spoiling the middle.'
    if has_token(t, 'puzzle', 'code'):
        return f'The [{anchor}](/guides/{target}) page has the full solution and the code list.'
    if 'steam-deck' in t or 'performance' in t or 'system-requirements' in t:
        return f'The [{anchor}](/guides/{target}) page covers the settings that actually hold a stable frame rate.'
    if has_token(t, 'multiplayer', 'co-op', 'crossplay'):
        return f'The [{anchor}](/guides/{target}) page covers the co-op setup and the common connection fixes.'
    return f'The [{anchor}](/guides/{target}) page goes deeper on the exact numbers and edge cases.'


def pick_targets(slug, related, all_slugs):
    """相关页优先，其次按词元重合度补足；不因文末已有链接而丢掉相关页。"""
    pool = [s for s in related if s and s != slug]
    rest = [s for s in all_slugs if s != slug and s not in pool]
    cur = rel_tokens(slug)
    rest.sort(key=lambda s: (-len(cur & rel_tokens(s)), s))
    out = []
    for s in pool + rest:
        if s not in out:
            out.append(s)
        if len(out) >= 6:
            break
    return out


def analyze(body):
    scan = NEXT_BLOCK_RE.sub(lambda m: ' ' * len(m.group(0)), body)
    m = END_SECTION_RE.search(scan)
    end_start = m.start() if m else len(body)
    guide_blocks = [(i, guide_target(b)) for i, b in enumerate(split_blocks(body)) if is_guide(b)]
    # 用块内偏移近似位置
    blocks = split_blocks(body)
    offsets, pos = [], 0
    for b in blocks:
        offsets.append(pos)
        pos += len(b) + 2
    total = max(1, len(body))
    guide_pos = []
    for i, t in guide_blocks:
        guide_pos.append((offsets[i], t))
    prose = []
    for i, b in enumerate(blocks):
        if offsets[i] >= end_start or re.match(r'^>\s*\[!next\]', b, re.I):
            continue
        for t in prose_targets(b):
            # 块内位置按块首近似
            prose.append((offsets[i], t))
    first_h2 = next((offsets[i] for i, b in enumerate(blocks) if re.match(r'^##\s', b)), total * 0.2)
    before70 = total * 0.7
    return blocks, offsets, guide_blocks, guide_pos, prose, first_h2, before70, total


def fix_post(path, dry_run=False):
    text = open(path, encoding='utf-8').read()
    fm, body = split_frontmatter(text)
    slug = os.path.splitext(os.path.basename(path))[0]
    blocks, offsets, guide_blocks, guide_pos, prose, first_h2, before70, total = analyze(body)
    related = fm.get('related') or []
    if isinstance(related, str):
        related = [x.strip().strip('"\'') for x in related.strip('[]').split(',') if x.strip()]
    related = [str(x) for x in related]
    sibling_files = glob.glob(os.path.join(os.path.dirname(path), '*.md')) + glob.glob(
        os.path.join(os.path.dirname(path), '*.mdx'))
    target_fm = {}
    for p in sibling_files:
        s = os.path.splitext(os.path.basename(p))[0]
        raw = open(p, encoding='utf-8').read()
        if re.search(r'^draft:\s*true', raw, re.M):
            continue
        target_fm[s], _ = split_frontmatter(raw)
    all_slugs = sorted(target_fm)
    used = {t for _, t in prose} | {t for _, t in guide_pos if t and t != slug}
    targets = pick_targets(slug, related, all_slugs)
    if not targets:
        return 0, 'no targets'
    changed = False

    # 1) guide 卡：自指、缺失、或在 70% 之后 → 统一放到开头
    real_guides = [(i, t) for i, t in guide_blocks if t and t != slug]
    need_guide = not real_guides or not any(off <= before70 for off, _ in guide_pos if _ != slug)
    existing_guide_target = guide_blocks[0][1] if guide_blocks else ''
    if existing_guide_target and existing_guide_target != slug:
        guide_target_new = existing_guide_target
    else:
        guide_target_new = targets[0]
    if need_guide:
        # 优先复用已有的 guide 块（自指或迟到），否则新建
        src_i = guide_blocks[0][0] if guide_blocks else None
        if src_i is not None:
            blk = blocks[src_i]
            blk = set_guide_target(blk, guide_target_new)
            blocks.pop(src_i)
            changed = True
        else:
            blk = f'> [!guide] {guide_target_new}'
            changed = True
        guide_block = blk
    else:
        guide_block = None

    # 2) 开头散文内链
    lead_exists = any(off < first_h2 for off, _ in prose)
    lead_block = None
    lead_target = None
    if not lead_exists:
        lead_target = next((t for t in targets if t != guide_target_new), targets[0])
        lead_block = lead_sentence(anchor_for(lead_target, target_fm.get(lead_target, {})), lead_target)
        changed = True

    # 3) 前 70% 至少 2 条（含 guide）
    early_prose = sum(1 for off, _ in prose if off <= before70)
    early_guide = 1 if (guide_block is not None or any(off <= before70 for off, _ in guide_pos if _ != slug)) else 0
    mid_block = None
    mid_target = None
    if early_prose + early_guide < 2 or len(prose) < 2:
        avoid = {lead_target, guide_target_new}
        mid_target = next((t for t in targets if t not in avoid and t not in used), None)
        if mid_target is None:
            mid_target = next((t for t in targets if t not in avoid), targets[-1])
        mid_block = mid_sentence(anchor_for(mid_target, target_fm.get(mid_target, {})), mid_target)
        changed = True

    if not changed:
        return 0, 'ok'

    # 插入点：Quick answer 之后，否则第一个普通段落之后
    lead_idx = None
    for i, b in enumerate(blocks):
        if b.strip().startswith('**Quick answer:**') or b.strip().startswith('> [!tip] Quick answer'):
            lead_idx = i + 1
            break
    if lead_idx is None:
        for i, b in enumerate(blocks):
            if re.match(r'^#\s', b):
                continue
            if is_prose_para(b):
                lead_idx = i + 1
                break
    if lead_idx is None:
        lead_idx = 1 if blocks else 0

    new_blocks = list(blocks)
    insert_at = lead_idx
    if lead_block:
        new_blocks.insert(insert_at, lead_block)
        insert_at += 1
    if guide_block:
        new_blocks.insert(insert_at, guide_block)
        insert_at += 1
    if mid_block:
        # 第一个 H2 之后的第一段之后
        h2_i = next((i for i, b in enumerate(new_blocks) if re.match(r'^##\s', b)), None)
        mid_at = None
        if h2_i is not None:
            for j in range(h2_i + 1, min(h2_i + 5, len(new_blocks))):
                if is_prose_para(new_blocks[j]):
                    mid_at = j + 1
                    break
            if mid_at is None:
                mid_at = h2_i + 1
        else:
            mid_at = min(insert_at + 1, len(new_blocks))
        new_blocks.insert(mid_at, mid_block)

    out_body = '\n\n'.join(b.rstrip() for b in new_blocks).rstrip() + '\n'
    out = text[:len(text) - len(body)] + out_body
    if dry_run:
        return 1, f'lead={lead_target or "-"} mid={mid_target or "-"} guide={guide_target_new if guide_block else "-"}'
    open(path, 'w', encoding='utf-8', newline='\n').write(out)
    return 1, f'lead={lead_target or "-"} mid={mid_target or "-"} guide={guide_target_new if guide_block else "-"}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--game', default=None)
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()
    pattern = f'content/{args.game}/posts/*' if args.game else 'content/*/posts/*'
    files = sorted(glob.glob(pattern + '.md') + glob.glob(pattern + '.mdx'))
    changed = 0
    for f in files:
        text = open(f, encoding='utf-8').read()
        if re.search(r'^draft:\s*true', text, re.M):
            continue
        n, msg = fix_post(f, dry_run=args.dry_run)
        if n:
            changed += 1
            print(f'{os.path.relpath(f, ROOT)}: {msg}')
    print(f'\n{"DRY-RUN " if args.dry_run else ""}changed={changed}/{len(files)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
