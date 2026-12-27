"""Shared settings for the end-to-end tests. Run them through tests/run-e2e.sh."""
import base64, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "output")  # screenshots and the generated test photo
os.makedirs(OUT, exist_ok=True)
BASE = os.environ.get("FITFOX_URL", "http://127.0.0.1:3100")
DATA_DIR = os.environ["FITFOX_DATA_DIR"]  # throwaway folder set by run-e2e.sh, never your real data/
UP = os.path.join(DATA_DIR, "uploads")
MOCK = os.environ.get("MOCK_URL", "http://127.0.0.1:4010")

op = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # localhost only, ignore proxies


def mock(path, data=None):
    return op.open(urllib.request.Request(MOCK + path, data=data.encode() if data else None)).read()


def big_jpeg(page):
    """A 4000x3000 JPEG drawn in the browser, to check client-side resizing."""
    p = os.path.join(OUT, "big.jpg")
    if not os.path.exists(p):
        url = page.evaluate("""() => { const c=document.createElement('canvas'); c.width=4000; c.height=3000;
          const g=c.getContext('2d'); g.fillStyle='#eee'; g.fillRect(0,0,4000,3000); g.fillStyle='#c84'; g.beginPath(); g.arc(2000,1500,1000,0,7); g.fill();
          return c.toDataURL('image/jpeg', 0.95) }""")
        open(p, "wb").write(base64.b64decode(url.split(",")[1]))
    return p


def shot(page, name):
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), full_page=True)
