"""Tier 1 visual-wins suite — recreated after /tmp/opencode was wiped.

A. Sessions: 8 cards, every photo distinct, per-item overrides land
B. Detail heroes match the listing row (same session, same photo)
C. Home: 7 distinct photos, hero is the brand shot, today card = activity frame
D. Discover: session cards distinct, community cards distinct, overrides land,
   community detail hero matches its listing card
E. Progress date line: one date token per row, never clipped at 1440
F. PR sanity (shipped e3acc13 behaviour): pill live, save writes the record
Fresh profile per run = seed state; F runs last because it writes.
"""
import re
import time
import urllib.parse
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By

BASE = "http://localhost:3111"
PASS = FAIL = 0


def check(name, ok, detail=""):
    global PASS, FAIL
    if ok:
        PASS += 1
        print(f"PASS  {name}")
    else:
        FAIL += 1
        print(f"FAIL  {name}  {detail}")


opts = Options()
opts.add_argument("--headless=new")
opts.add_argument("--no-sandbox")
opts.add_argument("--disable-gpu")
d = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)


def go(path, wait=2.4):
    d.get(BASE + path)
    time.sleep(wait)


def photo_name(src):
    """Works for both direct paths and /_next/image?url=%2Fphotos%2F… URLs."""
    if not src:
        return None
    s = urllib.parse.unquote(src)
    m = re.search(r"photos/([a-z0-9-]+\.jpg)", s)
    return m.group(1) if m else s.split("/")[-1]


def card_srcs(path):
    """Photo src of every session card on the page, keyed by card title."""
    go(path, 3.0)
    return d.execute_script(
        """
        return [...document.querySelectorAll("a[href^='/app/sessions/'] h3")]
          .map(h => ({
            title: h.innerText.trim(),
            href: h.closest('a').getAttribute('href'),
            src: (h.closest('a').querySelector('img') || {}).src || null,
          }));
        """
    )


def hero_src():
    return d.execute_script(
        "const i = document.querySelector('img'); return i ? i.src : null"
    )


def click_button(label):
    els = d.find_elements(By.XPATH, f"//button[normalize-space()='{label}']")
    if not els:
        return False
    d.execute_script("arguments[0].click();", els[0])
    return True


# ------------------------------------------------------- A. Sessions board
print("\n== A. Sessions photos ==")
d.set_window_size(1440, 900)
cards = card_srcs("/app/sessions")
check("A1 sessions = 8 cards", len(cards) == 8, str(len(cards)))
srcs = [c["src"] for c in cards]
check("A2 all session photos distinct", len(set(srcs)) == 8, str(srcs))


def card_for(title_fragment):
    for c in cards:
        if title_fragment.lower() in c["title"].lower():
            return c
    return None


hiit = card_for("HIIT 45")
check("A3 HIIT 45 override (group.jpg)",
      hiit and photo_name(hiit["src"]) == "group.jpg", str(hiit))
r10k = card_for("10K Build")
check("A4 10K build override (run-2.jpg)",
      r10k and photo_name(r10k["src"]) == "run-2.jpg", str(r10k))

# ------------------------------------------- B. Detail hero == listing photo
print("\n== B. Detail heroes match the listing ==")
for frag, label in (("HIIT 45", "B5 hiit hero matches card"),
                    ("10K Build", "B6 10k hero matches card"),
                    ("Bench", "B7 bench hero matches card")):
    c = card_for(frag)
    if not c:
        check(label, False, "card not found")
        continue
    go(c["href"], 3.0)
    hero = hero_src()
    check(label, photo_name(hero) is not None and
          photo_name(hero) == photo_name(c["src"]),
          f"hero={photo_name(hero)} card={photo_name(c['src'])}")

# ------------------------------------------------------------- C. Home
print("\n== C. Home photos ==")
go("/app", 3.0)
home = d.execute_script(
    "return [...document.querySelectorAll('img')].map(i => i.src)"
)
check("C1 home 7 photos", len(home) == 7, str(len(home)))
check("C2 home photos distinct", len(set(home)) == 7, str(home))
check("C3 hero is the brand shot",
      any(photo_name(s) == "hero-run.jpg" for s in home), str(home))
check("C4 today card = activity frame (gym.jpg)",
      any(photo_name(s) == "gym.jpg" for s in home), str(home))

# ---------------------------------------------------------- D. Discover
print("\n== D. Discover photos ==")
go("/app/discover", 3.2)
sess = d.execute_script(
    """
    const heads = [...document.querySelectorAll('h2,h3')];
    const grab = (label) => {
      const h = heads.find(x => x.innerText.trim().toLowerCase() === label);
      if (!h) return [];
      const sec = h.closest('section') || h.parentElement;
      return [...sec.querySelectorAll('img')].map(i => decodeURIComponent(i.src));
    };
    return { sessions: grab('sessions'), communities: grab('communities') };
    """
)
sess_names = [photo_name(s) for s in sess["sessions"]]
comm_names = [photo_name(s) for s in sess["communities"]]
check("D1 discover session cards distinct",
      len(sess_names) >= 4 and len(set(sess_names)) == len(sess_names),
      str(sess_names))
check("D2 discover shows all 8 communities, distinct",
      len(comm_names) == 8 and len(set(comm_names)) == 8,
      str(comm_names))
check("D3 hiit override lands in discover", "group.jpg" in sess_names,
      str(sess_names))
check("D4 10k override lands in discover", "run-2.jpg" in sess_names,
      str(sess_names))

# Community overrides resolve on the community routes themselves
for cid, want in (("yaba-run-club", "run-2.jpg"),
                  ("vi-women-who-run", "run-3.jpg"),
                  ("ikeja-beginners-fitness", "community.jpg")):
    go(f"/app/community/{cid}", 2.6)
    check(f"D5 {cid} override ({want})",
          photo_name(hero_src()) == want, str(photo_name(hero_src())))

# The community detail hero must match its Discover listing card
# (`sess` is the listing captured above — same board, same cards)
ikeja = [n for n in comm_names if n == "community.jpg"]
go("/app/community/ikeja-beginners-fitness", 2.6)
check("D6 community detail hero matches listing",
      len(ikeja) == 1 and photo_name(hero_src()) == "community.jpg",
      f"hero={photo_name(hero_src())} card={ikeja}")

# ---------------------------------------------------------- E. Progress
print("\n== E. Progress date line ==")
d.set_window_size(1440, 900)
go("/app/progress", 3.0)
rows_info = d.execute_script(
    """
    const els = [...document.querySelectorAll('span.num.block.truncate')]
      .filter(e => e.className.includes('text-[11px]'));
    return els.map(e => ({
      t: e.innerText.trim(),
      clipped: e.scrollWidth > e.clientWidth + 1,
    })).filter(r => !r.t.includes('→'));
    """
)
check("E1 workout rows present", len(rows_info) >= 6, str(len(rows_info)))
tokens = [r["t"] for r in rows_info]
single = [t for t in tokens if re.fullmatch(
    r"(Today|Yesterday|[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2})", t)]
check("E2 every date is one token", len(single) == len(tokens) and len(tokens) > 0,
      str(tokens))
clipped = [r for r in rows_info if r["clipped"]]
check("E3 no date clipped at 1440", not clipped, str(clipped))

# --------------------------------------------------------------- F. PRs
print("\n== F. PR tracking ==")
go("/app/log", 2.6)
pr_count = d.execute_script(
    """
    return [...document.querySelectorAll('span')]
      .filter(e => e.childElementCount === 0 && e.innerText.trim() === 'PR').length;
    """
)
check("F1 fresh log has no PR pill", pr_count == 0, str(pr_count))

# beat the recorded best (Bench Press 55kg) with 70kg
d.execute_script(
    """
    const inputs = [...document.querySelectorAll("input[placeholder='Exercise name']")];
    const w = inputs[0].closest('div').parentElement
      .querySelectorAll("input[type=number]")[2];
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(w, '70');
    w.dispatchEvent(new Event('input', { bubbles: true }));
    """
)
time.sleep(0.8)
pr_live = d.execute_script(
    """
    return [...document.querySelectorAll('span')]
      .filter(e => e.childElementCount === 0 && e.innerText.trim() === 'PR').length;
    """
)
check("F2 PR pill appears when beating the record", pr_live == 1, str(pr_live))

d.execute_script(
    "([...document.querySelectorAll('button')].find(b => b.innerText.includes('Save workout'))).click();"
)
time.sleep(0.8)
check("F3 save confirms", "workout logged" in d.execute_script(
    "return document.body.innerText").lower())

time.sleep(2.4)
check("F4 redirects to progress", d.current_url.endswith("/app/progress"), d.current_url)
body = d.execute_script("return document.body.innerText").lower()
check("F5 save rewrites the record row (55 → 70 kg)",
      "55 → 70 kg" in body and "5 records" in body,
      body[body.find("5 records") - 60: body.find("5 records") + 140]
      if "5 records" in body else "no records hint")

print(f"\n{PASS} passed, {FAIL} failed")
d.quit()
raise SystemExit(1 if FAIL else 0)
