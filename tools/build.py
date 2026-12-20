"""Build the self-contained visual game from source and original PNGs."""
import base64
import json
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
ipad = '--ipad' in sys.argv
art = {}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page()
    for path in sorted((root / "art").glob("*.png")):
        src = "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode()
        art[path.stem] = page.evaluate("""async ([src, ipad, key]) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const sheet = ["combat", "stride", "cast", "omens", "spirits"].includes(key);
          const logo = key === "titleInk";
          const canvas = document.createElement('canvas');
          canvas.width = logo ? 980 : sheet ? 768 : 1280;
          canvas.height = logo ? Math.round(980 * img.height / img.width) : sheet ? 512 : 720;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL(ipad ? (sheet || logo ? "image/png" : "image/jpeg") : "image/webp", .86);
        }""", [src, ipad, path.stem])
        print(path.name, len(art[path.stem]))
    browser.close()
files = ["battle", "sound", "scene", "journey", "atlas", "game"]
if ipad:
    files.insert(0, "voices")
source = '"use strict";\nconst packedArt=' + json.dumps(art) + ';\n'
source += '\n'.join((root / (name + '.js')).read_text() for name in files)
code = subprocess.run(["esbuild", "--target=safari13", "--minify-whitespace"],
                      input=source, text=True, capture_output=True, check=True).stdout
template = (root / 'tools/page.html').read_text()
if ipad:
    template = template.replace("正在载入灯市…", "iPad 版 · 正在载入灯市…").replace("灯灭以前", "iPad 版")
(root / ('ipad.html' if ipad else 'index.html')).write_text(template.replace('/* BUNDLE */', code.replace('</script', r'<\/script')))
