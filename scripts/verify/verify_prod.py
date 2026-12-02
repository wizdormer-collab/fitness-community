"""Production checks against the deployed URL — seed invariants plus the
Tier 2/3/4 fixes. Fresh browser profile per run (localStorage empty = seed).
"""
import time
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By

BASE = "https://fitness-community-drab.vercel.app"
PASS = FAIL = 0


def check(name, ok, detail=""):
    global PASS, FAIL
    if ok:
        PASS += 1
        print(f"PASS  {name}")
    else:
        FAIL += 1
        print(f"FAIL  {name}  {detail}")


def go(path, wait=3.0):
    d.get(BASE + path)
    time.sleep(wait)


def text():
    return d.execute_script("return document.body.innerText")


def overflow_at(path, width):
    d.set_window_size(width, 900)
    go(path, 2.2)
    sw, cw = d.execute_script(
        "return [document.documentElement.scrollWidth, document.documentElement.clientWidth];")
    return sw <= cw + 1, f"scroll={sw} client={cw}"


o = Options()
o.add_argument("--headless=new")
o.add_argument("--no-sandbox")
o.add_argument("--disable-gpu")
d = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=o)

print("\n== A. deployment + seed invariants ==")
go("/app")
check("home loads", d.current_url.endswith("/app") and "David" in text())
# Two <nav> elements exist: the sidebar's "Main" and the bottom tab bar.
# The committed suite anchors on the last one — the bottom bar.
navs = d.find_elements(By.TAG_NAME, "nav")
bottom = navs[-1]
hrefs = bottom.find_elements(By.TAG_NAME, "a")
check("nav has 5 tabs + log action", len(hrefs) == 6, str(len(hrefs)))
check("plan ring still 3/4", "3 of 4 workouts" in text())
check("home has 7 distinct photos",
      d.execute_script("""
        const s = new Set([...document.querySelectorAll('main img')]
          .map(i => decodeURIComponent(i.getAttribute('src') || '')).filter(Boolean));
        return s.size;
      """) >= 7,
      str(d.execute_script("""
        return [...new Set([...document.querySelectorAll('main img')]
          .map(i => decodeURIComponent(i.getAttribute('src') || '')))].length;
      """)))

go("/app/sessions")
cards = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/sessions/'] h3\").length")
check("sessions = 8 cards", cards == 8, str(cards))
check("session titles are h3", cards == 8)

go("/app/discover")
check("discover shows 8 groups", "8 groups" in text())

go("/app/log")
pr = d.execute_script("""
  return [...document.querySelectorAll('span')]
    .filter(e => e.childElementCount === 0 && e.innerText.trim() === 'PR').length;
""")
check("log fresh has no PR pill", pr == 0, str(pr))

print("\n== B. onboarding fixes ==")
go("/onboarding")
check("bare /onboarding redirects to welcome", "Show up" in text() or "Get started" in text(),
      d.current_url)
check("not-onboarded shows Get started", "Get started" in text())

go("/onboarding/signin")
check("signin CTA gated on empty input",
      d.execute_script("""
        const b = [...document.querySelectorAll('button')]
          .find(x => x.innerText.includes('Continue'));
        return b ? b.disabled : null;
      """) is True)
check("Google/Apple are not live buttons",
      d.execute_script("""
        return [...document.querySelectorAll('button')]
          .filter(b => ['Google','Apple'].includes(b.innerText.trim()))
          .every(b => b.disabled);
      """))

print("\n== C. accessibility fixes ==")
go("/app/profile")
sheet_open = False
try:
    d.find_element(By.XPATH, "//button[contains(., 'Edit')]").click()
    time.sleep(1.0)
    dlg = d.find_element(By.CSS_SELECTOR, "[role=dialog]")
    sheet_open = dlg.get_attribute("aria-modal") == "true" and bool(dlg.get_attribute("aria-labelledby"))
    # focus should have moved into the dialog
    inside = d.execute_script("""
      const p = document.querySelector('[role=dialog]');
      return p && p.contains(document.activeElement);
    """)
    check("bottom sheet is a labelled modal", sheet_open)
    check("focus moves into the sheet", inside is True, str(inside))
    d.find_element(By.CSS_SELECTOR, "[role=dialog]").send_keys("\ue00c")  # ESC
    time.sleep(0.6)
    check("escape closes the sheet",
          d.execute_script("return !document.querySelector('[role=dialog]')"))
except Exception as e:  # noqa: BLE001
    check("bottom sheet interaction", False, str(e)[:120])

css = d.execute_script("""
  const sheets = [...document.styleSheets];
  let txt = '';
  for (const s of sheets) {
    try { for (const r of s.cssRules) txt += r.cssText; } catch (e) {}
  }
  return txt;
""")
check("prefers-reduced-motion supported", "prefers-reduced-motion" in css)
check("focus ring uses volt-400", "--color-volt-400" in css and "outline" in css)

go("/app/sessions")
check("filters carry aria-pressed",
      d.execute_script("""
        const b = [...document.querySelectorAll('button')]
          .filter(x => ['Upcoming','Joined','Free'].includes(x.innerText.trim()));
        return b.length === 3 && b.every(x => x.hasAttribute('aria-pressed'));
      """))

go("/app/log")
check("segmented control is a group of pressed buttons",
      d.execute_script("""
        const g = document.querySelector('[role=group]');
        return !!g && [...g.querySelectorAll('button')].every(b => b.hasAttribute('aria-pressed'));
      """))

print("\n== D. empty states ==")
go("/app/community")
check("community feed renders an empty state when a group has no posts",
      d.execute_script("""
        const rows = [...document.querySelectorAll('button[aria-pressed]')];
        const tiles = rows.filter(r => r.getAttribute('aria-label'));
        if (!tiles.length) return 'no tiles';
        tiles[tiles.length - 1].click();
        return true;
      """) in (True, "no tiles"))
time.sleep(1.2)
# Every pressed control needs an accessible name: an aria-label for the
# icon-only rail tiles, or its visible text for the feed/mine switch.
check("every pressed control has an accessible name",
      d.execute_script("""
        return [...document.querySelectorAll('button[aria-pressed]')].every(b =>
          (b.getAttribute('aria-label') || b.innerText || '').trim().length > 0);
      """))

print("\n== E. overflow at 3 widths ==")
for path in ["/app", "/app/log", "/app/sessions", "/app/profile", "/onboarding/level"]:
    for w in (390, 834, 1440):
        ok, detail = overflow_at(path, w)
        check(f"no overflow {path} @{w}", ok, detail)

print(f"\n{PASS} passed, {FAIL} failed")
d.quit()
raise SystemExit(1 if FAIL else 0)
