#!/usr/bin/env python3
"""AI 生成 logo → 透明底 mark 全套（roguewiki/XKnow 方法的参数化版）。

纯色底（或近纯色底）的 AI 稿：按角点取背景色 → 色距抠底（软阈值过渡）→ 裁切
主体 → 方形画布居中 → 输出母版 512 + favicon 五件套（16/32/48/180 png + ico）。
小尺寸对细线 mark 做轻度 alpha 膨胀，防止 16px 发丝线消失。
后续主题化调色请先用 --tint 指定 ink 目标色再出件。

用法：
  python3 cutout-favicon.py --src <图片> --out <public目录> [--tint '#RRGGBB'] [--pad 0.06]
"""
import argparse
import os
import numpy as np
from PIL import Image, ImageFilter


def cutout(src, tint, pad_ratio, box):
    img = Image.open(src).convert('RGB')
    if box:
        x0, y0, x1, y1 = box
        img = img.crop((x0, y0, x1, y1))
    arr = np.array(img, dtype=np.float32)
    h, w, _ = arr.shape

    # 背景色 = 四角 8px 块的中位色
    corners = np.concatenate([
        arr[:8, :8].reshape(-1, 3), arr[:8, -8:].reshape(-1, 3),
        arr[-8:, :8].reshape(-1, 3), arr[-8:, -8:].reshape(-1, 3),
    ])
    bg = np.median(corners, axis=0)

    dist = np.sqrt(np.sum((arr - bg) ** 2, axis=2))
    alpha = np.clip((dist - 18.0) / 34.0, 0, 1)  # 软阈值：18 内为底，34 外为前景
    alpha = (alpha * 255).astype(np.uint8)

    if tint:
        t = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
        ink = dist > 52  # 实心前景按 tint 重上色，过渡像素按比例混合
        rgb = arr.copy()
        w_mix = np.clip((dist - 18.0) / 34.0, 0, 1)[..., None]
        rgb = arr * (1 - w_mix) + t[None, None, :] * w_mix
        rgb[~ink] = rgb[~ink]  # 过渡区保留混合
    else:
        rgb = arr

    rgba = np.dstack([rgb.astype(np.uint8), alpha])
    out = Image.fromarray(rgba, 'RGBA')

    # 裁切主体 bbox
    bbox = out.getbbox()
    out = out.crop(bbox)
    ew, eh = out.size
    side = int(max(ew, eh) * (1 + pad_ratio * 2))
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(out, ((side - ew) // 2, (side - eh) // 2), out)
    return canvas, tuple(int(v) for v in bg)


def solidify_at(master, size, tint, mark_ratio=0.85):
    """在目标尺寸上生成有边距的实心剪影：
    1. mark 按 mark_ratio 缩放并放入带 pad 保护的安全画布，彻底防止膨胀核越过画布边界；
    2. 二值化 + 闭运算封闭悬浮线缺口；
    3. 从外部安全背景种子点 flood-fill，将外部背景标记，反转得到完整手柄内部实心；
    4. 裁切回目标尺寸 (size, size)；
    5. 十字键精确定位与镂空（16px 采用 3x3 锐化十字，32px 采用微圆角十字）；
    6. 前景像素重上色为 ink/tint，32px 施加微量边缘平滑。"""
    inner = round(size * mark_ratio)
    mark = master.resize((inner, inner), Image.Resampling.LANCZOS)

    pad = 8
    big_sz = size + pad * 2
    canvas = Image.new('L', (big_sz, big_sz), 0)

    offset = (size - inner) // 2
    canvas.paste(mark.getchannel('A'), (offset + pad, offset + pad))

    arr = np.array(canvas)
    bin_mask = (arr >= 70).astype(np.uint8) * 255

    k = 5 if size >= 32 else 3
    closed = Image.fromarray(bin_mask).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))

    flood = closed.copy()
    from PIL import ImageDraw
    ImageDraw.floodfill(flood, (0, 0), 128)
    fa = np.array(flood)

    filled = np.zeros_like(fa)
    filled[fa != 128] = 255

    # 裁切回目标尺寸 (size, size)
    res = filled[pad:pad + size, pad:pad + size].copy()

    # 16px 极小尺寸对称微调
    if size <= 16 and res.shape[0] > 10 and res.shape[1] > 14:
        res[10, 14] = 0

    # 十字键镂空（按实际手柄十字相对坐标）
    cx = offset + inner * 0.339
    cy = offset + inner * 0.394

    hole = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(hole)

    if size <= 16:
        ix, iy = int(round(cx)), int(round(cy))
        for dx, dy in [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)]:
            if 0 <= ix + dx < size and 0 <= iy + dy < size:
                hole.putpixel((ix + dx, iy + dy), 255)
    else:
        arm = max(2.0, inner * 0.095)
        thick = max(1.5, inner * 0.055)
        d.rounded_rectangle([cx - thick, cy - arm, cx + thick, cy + arm], radius=1, fill=255)
        d.rounded_rectangle([cx - arm, cy - thick, cx + arm, cy + thick], radius=1, fill=255)

    hole_arr = np.array(hole)
    res[hole_arr > 100] = 0

    alpha_img = Image.fromarray(res.astype(np.uint8))
    if size >= 32:
        alpha_img = alpha_img.filter(ImageFilter.GaussianBlur(0.35))

    alpha = np.array(alpha_img)
    ink = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)] if tint else [223, 227, 245], dtype=np.uint8)
    rgb = np.tile(ink, (size, size, 1))
    return Image.fromarray(np.dstack([rgb, alpha]), 'RGBA')


def line_native(master, size):
    """线稿直出：母版 LANCZOS 直接缩，零增强（设计感最完整）"""
    return master.resize((size, size), Image.Resampling.LANCZOS)


def line_crisp(master, size, gamma=0.55):
    """线稿提锐：alpha 伽马把抗锯齿中间调拉回不透明——不加粗不填实，只找回小尺寸的存在感"""
    im = m_resize = master.resize((size, size), Image.Resampling.LANCZOS)
    a = np.array(im.getchannel('A'), dtype=np.float32) / 255.0
    a = (a ** gamma * 255).astype(np.uint8)
    im.putalpha(Image.fromarray(a))
    return im


def line_bold(master, size):
    """48px 档：保留线稿性格，只把 alpha 轻膨胀一号（细线在 48px 已可读，不需要填实）。"""
    im = master.resize((size, size), Image.Resampling.LANCZOS)
    a = im.getchannel('A').filter(ImageFilter.MaxFilter(3))
    im.putalpha(a)
    return im


def emit(master, out_dir, tint=None, tile_rgb=(19, 27, 46)):
    os.makedirs(os.path.join(out_dir, 'images/site'), exist_ok=True)
    m512 = master.resize((512, 512), Image.Resampling.LANCZOS)
    m256 = master.resize((256, 256), Image.Resampling.LANCZOS)
    m512.save(os.path.join(out_dir, 'images/site', 'mark-512.png'))
    m256.save(os.path.join(out_dir, 'images/site', 'mark-256.png'))
    m512.save(os.path.join(out_dir, 'images/site', 'mark-512.webp'), format='WEBP')
    m256.save(os.path.join(out_dir, 'images/site', 'mark-256.webp'), format='WEBP')

    rendered = {
        16: solidify_at(master, 16, tint) if SMALL == 'solid' else line_crisp(master, 16),
        32: solidify_at(master, 32, tint) if SMALL == 'solid' else line_crisp(master, 32),
        48: line_native(master, 48),
    }
    # 16/32/48/180 全部叠不透明底色（取自原稿背景）：透明底浅 ink 在浅色主题标签页会隐形
    for s_ in (16, 32, 48):
        tile = Image.new('RGB', (s_, s_), tile_rgb)
        tile.paste(rendered[s_], (0, 0), rendered[s_])
        rendered[s_] = tile
    rendered[16].save(os.path.join(out_dir, 'favicon-16x16.png'))
    rendered[32].save(os.path.join(out_dir, 'favicon-32x32.png'))
    rendered[48].save(os.path.join(out_dir, 'favicon-48x48.png'))
    tile = Image.new('RGB', (180, 180), tile_rgb)
    line180 = master.resize((180, 180), Image.Resampling.LANCZOS)
    tile.paste(line180, (0, 0), line180)
    tile.save(os.path.join(out_dir, 'apple-touch-icon.png'))
    rendered[48].save(os.path.join(out_dir, 'favicon.ico'), format='ICO',
                      sizes=[(16, 16), (32, 32), (48, 48)], append_images=[rendered[16], rendered[32]])
    print('✓ mark-512/256(png+webp) + favicon 16/32(线稿提锐)/48(线稿直出)/180(线稿) 全部叠底 →', out_dir)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--tint', default=None, help='ink 目标色 #RRGGBB（主题化）')
    ap.add_argument('--pad', type=float, default=0.06)
    ap.add_argument('--small', default='line', choices=['line', 'solid'], help='16/32 小尺寸形态：line=线稿提锐(默认,设计感) solid=实心剪影(可选)')
    ap.add_argument('--box', default=None, help='预裁 x0,y0,x1,y1（像素，favicon 只要 logo 时用它切掉文字区）')
    a = ap.parse_args()
    box = [int(v) for v in a.box.split(',')] if a.box else None
    SMALL = a.small
    m, bg = cutout(a.src, a.tint, a.pad, box)
    emit(m, a.out, a.tint, tile_rgb=bg)
