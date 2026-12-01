"""Regression suite — recreated after /tmp/opencode was wiped, rebuilt against
the current build. Fresh profile per run = seed (DA, 2 joined sessions).

Covers:
  A. Overflow — 4 redesigned routes x 3 widths (390 / 834 / 1440)
  B. Sessions — filters + join end-to-end
  C. Discover — search, category chips, empty state + recovery
  D. Home — surfaces, 7 distinct photos, plan/progress links
  E. Progress — de-dup invariants (records / days trained / where time goes)
  F. Bottom nav — 5 tabs, Discover reachable
  G. Log — fresh form carries no PR pill
Run verify_t1.py and verify_phase1.py separately.
"""
import re
import time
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


def text():
    return d.execute_script("return document.body.innerText")


def low():
    return text().lower()


def cards(path=None):
    if path:
        go(path)
    return d.execute_script(
        "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
    )


def photos():
    return d.execute_script(
        "return [...document.querySelectorAll('img')].map(i => i.getAttribute('src'))"
    )


def click_button(label, partial=True):
    xp = (
        f"//button[contains(., '{label}')]"

        if partial
        else f"//button[normalize-space()='{label}']"
    )
    els = d.find_elements(By.XPATH, xp)
    if not els:
        return False
    d.execute_script("arguments[0].click();", els[0])
    return True


# ------------------------------------------------------------- A. overflow
print("\n== A. overflow: 4 routes x 3 widths ==")
for path in ("/app", "/app/discover", "/app/sessions", "/app/progress"):
    for w in (390, 834, 1440):
        d.set_window_size(w, 900)
        go(path)
        over = d.execute_script(
            "return document.documentElement.scrollWidth - window.innerWidth"
        )
        check(f"overflow {path} @{w}", over <= 1, f"overflow={over}px")

# ----------------------------------------------------------- B. sessions
print("\n== B. Sessions filters + join ==")
d.set_window_size(1440, 900)
check("sessions upcoming = 8 cards", cards("/app/sessions") == 8, str(cards()))

click_button("Joined", partial=False)
time.sleep(0.6)
check("sessions joined = 2 (fresh)", cards() == 2, str(cards()))

click_button("Free", partial=False)
time.sleep(0.6)
check("sessions free = 4", cards() == 4, str(cards()))

click_button("Upcoming", partial=False)
time.sleep(0.6)
check("sessions back to 8", cards() == 8, str(cards()))

# open a session the user has NOT joined (3rd card = Sunday Yoga).
# The header's host link also matches the href prefix, so anchor on the h4.
d.execute_script(
    "document.querySelectorAll(\"a[href^='/app/sessions/'] h4\")[2].closest('a').click();"
)
time.sleep(3.0)
check("session detail opens", "/app/sessions/" in d.current_url, d.current_url)
body = low()
check("detail shows join action", "join session" in body, body[:160])

click_button("Join session", partial=False)
time.sleep(0.8)
check("join flips to leave", "leave session" in low())

d.back()
time.sleep(2.4)
click_button("Joined", partial=False)
time.sleep(0.6)
check("joined count = 3 after join", cards() == 3, str(cards()))

# ----------------------------------------------------------- C. discover
print("\n== C. Discover search + chips ==")
go("/app/discover", 3.0)
chips = d.find_elements(
    By.XPATH, "//button[@aria-pressed and not(contains(@class,'hidden'))]"
)
check("discover category rail renders", len(chips) >= 9, str(len(chips)))

d.find_element(By.ID, "discover-q").send_keys("lekki")
time.sleep(1.2)
body = low()
check("search returns results", "no matches for" not in body and "lekki" in body)
check(
    "search shows a session result",
    d.execute_script(
        "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
    )
    > 0,
)

d.find_element(By.ID, "discover-q").clear()  # does not fire React; clear via JS
d.execute_script(
    """
    const el = document.getElementById('discover-q');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, 'zzzqqq-nothing');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    """
)
time.sleep(1.2)
check("nonsense query shows empty state", "no matches for" in low())
check(
    "empty state offers recovery",
    d.find_elements(By.XPATH, "//button[contains(., 'Clear search')]") != [],
)
click_button("Clear search")
time.sleep(1.2)
check("clear search recovers", "no matches for" not in low())

click_button("Gyms", partial=False)
time.sleep(1.0)
body = low()
check("category chip filters", "no matches for" not in body and "gyms" in body)

click_button("Trainers", partial=False)
time.sleep(1.0)
trainer_links = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/trainers/']\").length"
)
check("trainers category links to profiles", trainer_links >= 5, str(trainer_links))

# --------------------------------------------------------------- D. home
print("\n== D. Home surfaces ==")
go("/app", 3.0)
srcs = photos()
check("home renders 7 photos", len(srcs) == 7, str(len(srcs)))
check("home photos all distinct", len(set(srcs)) == 7, str(srcs))
check(
    "home has today's session card",
    d.execute_script(
        "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
    )
    >= 3,
)
body = low()
check("home community section", "your community" in body)
check("home progress link", d.find_elements(By.CSS_SELECTOR, "a[href='/app/progress']") != [])
check("home weekly plan link", d.find_elements(By.CSS_SELECTOR, "a[href='/app/plans']") != [])
check("home record band", "record" in body)

# ----------------------------------------------------------- E. progress
print("\n== E. Progress de-dup ==")
go("/app/progress", 3.0)
body = text()
lowbody = body.lower()
check("progress 5 records", lowbody.count("5 records") == 1, str(lowbody.count("5 records")))
check("progress days trained once", lowbody.count("days trained") == 1,
      str(lowbody.count("days trained")))
check("progress where time goes once", lowbody.count("where time goes") == 1,
      str(lowbody.count("where time goes")))
streaks = re.findall(r"\d+-day streak", lowbody)
check("progress one streak chip", len(streaks) == 1, str(streaks))
check(
    "progress weekly plan action",
    d.find_elements(By.CSS_SELECTOR, "a[href='/app/plans']") != [],
)

# ---------------------------------------------------------------- F. nav
print("\n== F. Bottom nav ==")
go("/app")
navs = d.find_elements(By.TAG_NAME, "nav")
check("page has nav", len(navs) >= 1, str(len(navs)))
last = navs[-1]
links = last.find_elements(By.TAG_NAME, "a")
hrefs = [a.get_attribute("href") for a in links]
check("nav has 5 tabs + log action", len(hrefs) == 6, str(hrefs))
check(
    "nav reaches Discover",
    any(h.endswith("/app/discover") for h in hrefs),
    str(hrefs),
)
check(
    "nav order home→log",
    [h.rsplit("/app", 1)[-1] for h in hrefs]
    == ["", "/discover", "/sessions", "/progress", "/profile", "/log"],
    str(hrefs),
)

# ---------------------------------------------------------------- G. log
print("\n== G. Log fresh ==")
go("/app/log", 2.6)
pr = d.execute_script(
    """
    return [...document.querySelectorAll('span,div')]
      .filter(e => e.childElementCount === 0 && e.innerText.trim() === 'PR').length;
    """
)
check("log fresh has no PR pill", pr == 0, str(pr))
body = low()
check("log renders modes", "strength" in body and "run" in body)
check(
    "log points at wearables",
    d.find_elements(By.CSS_SELECTOR, "a[href='/app/wearables']") != [],
)

# ------------------------------------------------------- H. other surfaces
print("\n== H. Surfaces ==")
go("/app/profile", 2.6)
check("profile wearable setting", "wearables" in low() and "not connected" in low())
go("/app/checkin", 2.6)
check("check-in renders", "check in" in low() and "scan qr code" in low())
go("/app/notifications", 2.6)
check("notifications render", "notification" in low())

print(f"\n{PASS} passed, {FAIL} failed")
d.quit()
raise SystemExit(1 if FAIL else 0)
