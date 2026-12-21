"""Bake the portal glass and the original moving highlights into a single video."""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ASSETS = Path(__file__).resolve().parents[1] / "public/assets/themes"
WIDTH, HEIGHT = 1280, 720
# 영상 원본 좌표. 각 사각형에는 거울 하나와 금테가 들어간다.
PORTALS = [
    ("magic-kingdom", (78, 221, 348, 563)),
    ("ninja-world", (377, 227, 623, 550)),
    ("unknown-space", (655, 227, 905, 550)),
    ("dream-door", (933, 221, 1204, 563)),
]


def prepare(name, box, first):
    x, y, right, bottom = box
    region = np.s_[y:bottom, x:right]
    base = first[region].astype(np.float32)
    # 보라색 유리만 중심에서 채워 금속 테두리와 보석의 실루엣을 보존한다.
    purple = base[:, :, 2] - base[:, :, 0] > 8
    mask = Image.fromarray(purple.astype("uint8") * 255).copy()
    ImageDraw.floodfill(mask, (mask.width // 2, mask.height // 2), 128)
    mask = mask.point(lambda v: 255 if v == 128 else 0)
    mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    bounds = mask.getbbox()
    scene = Image.new("RGB", mask.size)
    scene.paste(ImageOps.fit(Image.open(ASSETS / (name + ".png")).convert("RGB"),
                             (bounds[2] - bounds[0], bounds[3] - bounds[1])), bounds[:2])
    photo = np.array(scene, dtype=np.float32)
    depth = (np.arange(mask.height) - bounds[1]) / (bounds[3] - bounds[1])
    shade = np.clip((depth - .55) / .45, 0, 1)[:, None, None] * .7
    photo = photo * (1 - shade) + np.array([33, 16, 47]) * shade
    # 금테 바로 안쪽은 원본 유리로 남기고, 안으로 들어갈수록 풍경이 선명해진다.
    # 두 폭의 음영을 섞어 밝은 하늘과 어두운 숲 모두 경계가 부드럽게 이어지게 한다.
    inset = mask.filter(ImageFilter.MinFilter(9))
    contact = np.asarray(inset.filter(ImageFilter.GaussianBlur(3)), dtype=np.float32) / 255
    recess = np.asarray(inset.filter(ImageFilter.GaussianBlur(10)), dtype=np.float32) / 255
    # 고정된 연속 마스크를 사용한다. 반짝임의 색이 바뀌어도 유리 윤곽은 움직이지 않는다.
    coverage = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255
    coverage = np.clip((coverage - .25) / .65, 0, 1)
    coverage = coverage * coverage * (3 - 2 * coverage)
    alpha = (coverage * (.72 * contact + .28 * recess))[:, :, None]
    print(name, bounds, flush=True)
    return region, base, photo, alpha


def compose(frame, portals):
    result = frame.copy()
    for region, base, photo, alpha in portals:
        live = frame[region].astype(np.float32)
        # 원래 유리보다 밝아진 광량만 풍경에 더해 금테 앞뒤로 빛줄기가 이어진다.
        light = np.clip((live - base - 5) / np.maximum(255 - base, 1), 0, 1)
        # 금테 근처에서만 압축 영상의 블록 모양을 완화하고 중앙의 가는 빛줄기는 살린다.
        glow = Image.fromarray(np.rint(light * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.25))
        light += (np.asarray(glow, dtype=np.float32) / 255 - light) * (1 - alpha)
        lit = photo + (255 - photo) * light
        result[region] = np.rint(np.clip(live + (lit - live) * alpha, 0, 255)).astype("uint8")
    return result


def main(ffmpeg):
    common = [ffmpeg, "-loglevel", "error"]
    raw = ["-f", "rawvideo", "-pix_fmt", "rgb24"]
    with subprocess.Popen(common + ["-i", str(ASSETS / "mirror-hall-loop.mp4"), "-an",
                                    *raw, "-"], stdout=subprocess.PIPE) as decoder, subprocess.Popen(
        common + ["-y", *raw, "-s", f"{WIDTH}x{HEIGHT}", "-r", "24", "-i", "-",
                  "-c:v", "libx264", "-crf", "15", "-pix_fmt", "yuv420p", "-movflags",
                  "+faststart", str(ASSETS / "mirror-hall-scenes.mp4")], stdin=subprocess.PIPE
    ) as encoder:
        portals = []
        while data := decoder.stdout.read(WIDTH * HEIGHT * 3):
            frame = np.frombuffer(data, np.uint8).reshape(HEIGHT, WIDTH, 3)
            if not portals:
                portals = [prepare(name, box, frame) for name, box in PORTALS]
                Image.fromarray(compose(frame, portals)).save(ASSETS / "mirror-hall-scenes.webp", quality=92)
            encoder.stdin.write(compose(frame, portals).tobytes())
        encoder.stdin.close()
        if encoder.wait() or decoder.wait():
            raise RuntimeError("Video processing failed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    main(parser.parse_args().ffmpeg)

