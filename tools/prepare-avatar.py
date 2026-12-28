#!/usr/bin/env python3
"""Chuẩn bị một nhân vật Microsoft Rocketbox (giấy phép MIT) cho bản 3D trên web.

Cách dùng:
  python3 tools/prepare-avatar.py <thư mục tải về của nhân vật> <mã kết cấu, vd f003> <thư mục đích> [--recolor]

--recolor: đổi các điểm ảnh hồng/đỏ tía đậm trên kết cấu thân (áo) sang tím, không đụng màu da.

Thư mục nguồn cần có <Tên>_facial.fbx và các kết cấu *.tga (2048×2048) tải từ
https://github.com/microsoft/Microsoft-Rocketbox (Assets/Avatars/...).
Cần numpy và lệnh `sips` của macOS (đọc TGA, ghi JPEG/PNG).

Kết quả:
  head_color.jpg, body_color.jpg        màu da/quần áo (sRGB)
  head_normal.jpg, body_normal.jpg      bản đồ pháp tuyến
  head_rough.jpg, body_rough.jpg        độ nhám (đảo từ bản đồ specular của 3ds Max)
  hair_color.jpg + hair_alpha.png       tóc, mi: màu và độ trong tách riêng (nhẹ hơn PNG RGBA 4 lần)
  avatar.fbx                            bản sao tệp _facial.fbx (có 52 biểu cảm ARKit + 15 khẩu hình)
  avatar-fbx.js                         cùng nội dung, mã hoá base64 trong một module JS: nơi lưu trữ chỉ phục vụ
                                        tệp .fbx dưới dạng tải về thì trang vẫn nạp được mô hình
"""
import base64
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np


def read_tga(path):
    data = Path(path).read_bytes()
    id_len, cmap_type, img_type = data[0], data[1], data[2]
    if cmap_type != 0 or img_type not in (2, 3):
        raise SystemExit(f'{path}: chỉ hỗ trợ TGA không nén (kiểu 2/3), gặp kiểu {img_type}')
    w = int.from_bytes(data[12:14], 'little')
    h = int.from_bytes(data[14:16], 'little')
    bpp = data[16]
    desc = data[17]
    ch = bpp // 8
    px = np.frombuffer(data, dtype=np.uint8, count=w * h * ch, offset=18 + id_len).reshape(h, w, ch)
    if not desc & 0x20:  # gốc ở góc dưới: lật lại để hàng đầu là đỉnh ảnh
        px = px[::-1]
    if ch >= 3:
        rgb = px[..., [2, 1, 0]]
        a = px[..., 3] if ch == 4 else None
        return rgb, a
    return px[..., 0], None


def write_tga(path, img):
    h, w = img.shape[:2]
    gray = img.ndim == 2
    header = bytearray(18)
    header[2] = 3 if gray else 2
    header[12:14] = w.to_bytes(2, 'little')
    header[14:16] = h.to_bytes(2, 'little')
    header[16] = 8 if gray else 24
    header[17] = 0x20  # gốc ở góc trên
    body = img if gray else img[..., [2, 1, 0]]
    Path(path).write_bytes(bytes(header) + np.ascontiguousarray(body, dtype=np.uint8).tobytes())


def violet(rgb):
    """Dịch sắc độ vùng hồng/đỏ tía bão hoà (áo) về tím than, giữ độ sáng tương đối; da (cam, ít bão hoà) giữ nguyên."""
    f = rgb.astype(np.float32) / 255.0
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    mx = f.max(axis=2)
    mn = f.min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # Hồng/tía: đỏ và lam cùng trội hơn lục.
    pink = (r > g * 1.25) & (b > g * 1.05) & (sat > 0.3)
    w = np.clip((sat - 0.3) / 0.2, 0, 1) * pink
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    target = np.stack([lum * 1.12, lum * 0.66, lum * 1.6], axis=-1)
    target = np.clip(target * 0.9, 0, 1)
    out = f * (1 - w[..., None]) + target * w[..., None]
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


def sips(src, dst, fmt, quality=None, size=None):
    cmd = ['sips', '-s', 'format', fmt]
    if quality:
        cmd += ['-s', 'formatOptions', str(quality)]
    if size:
        cmd += ['-Z', str(size)]
    subprocess.run(cmd + [str(src), '--out', str(dst)], check=True, capture_output=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    recolor = '--recolor' in sys.argv
    if len(args) != 3:
        raise SystemExit(__doc__)
    src, code, out = Path(args[0]), args[1], Path(args[2])
    out.mkdir(parents=True, exist_ok=True)
    tex = lambda name: src / f'{code}_{name}.tga'
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for part, size in (('head', None), ('body', None)):
            if part == 'body' and recolor:
                rgb, _ = read_tga(tex('body_color'))
                write_tga(tmp / 'body_recolor.tga', violet(rgb))
                sips(tmp / 'body_recolor.tga', out / 'body_color.jpg', 'jpeg', 88)
            else:
                sips(tex(f'{part}_color'), out / f'{part}_color.jpg', 'jpeg', 88)
            sips(tex(f'{part}_normal'), out / f'{part}_normal.jpg', 'jpeg', 92, None if part == 'head' else 1024)
            spec, _ = read_tga(tex(f'{part}_specular'))
            if spec.ndim == 3:
                spec = spec.mean(axis=2)
            rough = np.clip(0.88 - 0.62 * (spec.astype(np.float32) / 255.0), 0.2, 1.0)
            write_tga(tmp / 'rough.tga', (rough * 255).astype(np.uint8))
            sips(tmp / 'rough.tga', out / f'{part}_rough.jpg', 'jpeg', 90, 1024)
        rgb, alpha = read_tga(tex('opacity_color'))
        if alpha is None:
            raise SystemExit('Kết cấu opacity không có kênh alpha')
        write_tga(tmp / 'hair_rgb.tga', rgb)
        sips(tmp / 'hair_rgb.tga', out / 'hair_color.jpg', 'jpeg', 88, 1024)
        write_tga(tmp / 'hair_a.tga', alpha)
        sips(tmp / 'hair_a.tga', out / 'hair_alpha.png', 'png')
    fbx = next(src.glob('*_facial.fbx'))
    shutil.copyfile(fbx, out / 'avatar.fbx')
    b64 = base64.b64encode(fbx.read_bytes()).decode('ascii')
    (out / 'avatar-fbx.js').write_text(
        '// Tệp avatar.fbx mã hoá base64 (tạo bởi tools/prepare-avatar.py). Không sửa tay.\n'
        f'export default "{b64}";\n',
        encoding='utf-8',
    )
    total = 0
    for f in sorted(out.iterdir()):
        total += f.stat().st_size
        print(f'{f.stat().st_size / 1024:8.0f} KB  {f.name}')
    print(f'{total / 1024 / 1024:8.1f} MB  tổng')


if __name__ == '__main__':
    main()
