"""Phase 1 suite — trainer profiles, host flow, weekly plan, wearables.

Order matters: the suite runs on a fresh profile (localStorage empty = seed),
so the plans checks that depend on seed state run BEFORE the host flow writes
an extra session, and the wearable checks run before the host flow too.

A. Overflow — 4 new routes x 3 widths (390 / 834 / 1440)
B. Weekly plan (fresh seed state) — ring, preferred days, derived grid
C. Trainer profile route — replaces the Discover sheet
D. Wearables — connection UI, honest copy, persistence
E. Host flow — create -> detail -> Sessions/Discover/plan, filters update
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
    """Rendered text — ignores React's SSR comment nodes, respects case."""
    return d.execute_script("return document.body.innerText")


def low():
    return text().lower()


def overflow(path, width):
    d.set_window_size(width, 900)
    go(path)
    return d.execute_script(
        "return document.documentElement.scrollWidth - window.innerWidth"
    )


def count_cards(path):
    go(path)
    return d.execute_script(
        "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
    )


def set_value(js_selector, value):
    """React-safe input write (native setter + input event)."""
    d.execute_script(
        """
        const el = document.querySelector(arguments[0]);
        if (!el) return false;
        const proto = el.tagName === 'TEXTAREA'
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, arguments[1]);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
        """,
        js_selector,
        value,
    )


# ---------------------------------------------------------------- A. overflow
print("\n== A. overflow: 4 new routes x 3 widths ==")
for path in ("/app/plans", "/app/wearables", "/app/sessions/new", "/app/trainers/t-ify"):
    for w in (390, 834, 1440):
        over = overflow(path, w)
        check(f"overflow {path} @{w}", over <= 1, f"overflow={over}px")

# ------------------------------------------------------------------ B. plans
print("\n== B. weekly plan (fresh seed state) ==")
d.set_window_size(1440, 900)
go("/app/plans")

body = low()
check("plans renders", "weekly plan" in body)
check("plans ring 3/4", re.search(r"\b3/4\b", text()) is not None, text()[:120])
check(
    "plans honest callout",
    "this plan is derived, not prescribed" in body,
)
check(
    "plans setup row lists preferred days",
    "mon, tue, thu, sat" in body,
    body[body.find("training days"): body.find("training days") + 90]
    if "training days" in body else "no training days row",
)
preferred = d.execute_script(
    """
    return [...document.querySelectorAll('span')]
      .filter(e => e.childElementCount === 0 &&
                   e.innerText.trim().toLowerCase() === 'preferred').length;
    """
)
check("plans 4 preferred badges", preferred == 4, f"found {preferred}")
check(
    "plans Monday free copy",
    "a preferred training day with nothing booked yet" in body,
)
check("plans seed Wed session", "bench & squat night" in body)
check("plans seed Sat session", "saturday 5km run" in body)
check("plans links to sessions", d.find_elements(By.CSS_SELECTOR, "a[href='/app/sessions']") != [])

# ------------------------------------------------------------- C. trainers
print("\n== C. trainer profile route ==")
go("/app/discover", 3.0)
d.find_element(By.ID, "discover-q").send_keys("trainer")
time.sleep(0.8)
hrefs = d.execute_script(
    "return [...document.querySelectorAll(\"a[href^='/app/trainers/']\")].map(a => a.getAttribute('href'))"
)
check("discover trainer cards link to profiles", len(hrefs) >= 5, f"{len(hrefs)} links")
check("trainer href shape", all(h.startswith("/app/trainers/t-") for h in hrefs), str(hrefs[:3]))

go("/app/trainers/t-ify")
body = low()
check("trainer page shows name", "ify okonkwo" in body)
check("trainer verified pill", "verified" in body)
check("trainer rating line", "reviews" in body)
check("trainer details list", "speciality" in body and "availability" in body)
check("trainer phase 2 callout", "bookings and payments arrive in phase 2" in body)
rows = d.find_elements(By.CSS_SELECTOR, "a[href^='/app/sessions/']")
check("trainer area sessions listed", len(rows) >= 1, f"{len(rows)} rows")

go("/app/trainers/not-a-trainer")
check("trainer not-found state", "trainer not found" in low())

# seed session detail still resolves
go("/app/sessions/bench-squat-night")
check("seed session detail intact", "bench & squat night" in low())
check(
    "seed session chat intact",
    "rack 3 is reserved for us" in low(),
)

# ------------------------------------------------------------- D. wearables
print("\n== D. wearables connection UI ==")
go("/app/wearables")
body = low()
check("wearables lists 4 devices", all(
    n in body for n in ("apple watch", "garmin", "fitbit", "strava")
))
check("wearables honest copy", "no data is read from these services" in body)
check("wearables no-api line", "not wired up in the prototype" in body)
connects = d.find_elements(By.XPATH, "//button[normalize-space()='Connect']")
check("wearables 4 connect buttons", len(connects) == 4, f"{len(connects)}")
check(
    "wearables fresh = none connected",
    d.find_elements(By.XPATH, "//button[normalize-space()='Disconnect']") == [],
)

# connect Apple Watch
d.execute_script("arguments[0].click();", connects[0])
time.sleep(0.6)
body = low()
check("apple watch shows Connected", "connected" in body)
check("apple watch button flips", d.find_elements(By.XPATH, "//button[normalize-space()='Disconnect']") != [])

# persistence
go("/app/wearables", 2.6)
check(
    "wearable connection persists",
    d.find_elements(By.XPATH, "//button[normalize-space()='Disconnect']") != [],
)

go("/app/log", 2.6)
body = low()
check("log subtitle names the device", "apple watch is connected, but no data is read" in body, body[:200])
check("log chip shows count", "1 wearable connected" in body)

go("/app/profile", 2.6)
check("profile settings shows device", "apple watch" in low())

# disconnect round-trip
go("/app/wearables", 2.6)
disc = d.find_elements(By.XPATH, "//button[normalize-space()='Disconnect']")
check("exactly one disconnect button", len(disc) == 1, str(len(disc)))
if disc:
    d.execute_script("arguments[0].click();", disc[0])
    time.sleep(0.6)
go("/app/wearables", 2.6)
check(
    "disconnect clears the status",
    d.find_elements(By.XPATH, "//button[normalize-space()='Disconnect']") == [],
)
go("/app/profile", 2.6)
check("profile back to not connected", "not connected" in low())

# ---------------------------------------------------------- E. host flow
print("\n== E. host flow ==")
d.set_window_size(1440, 900)
go("/app/sessions")
fresh = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
)
check("sessions fresh = 8 cards", fresh == 8, str(fresh))
free = d.find_elements(By.XPATH, "//button[contains(., 'Free')]")
d.execute_script("arguments[0].click();", free[0])
time.sleep(0.6)
free_count = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
)
check("sessions free filter = 4 (fresh)", free_count == 4, str(free_count))

go("/app/sessions/new")
body = low()
check("host form renders", "host a session" in body and "preview" in body)
check("host form honest note", "created on this device" in body)

# validation: empty title
d.execute_script(
    "([...document.querySelectorAll('button')].find(b => b.innerText.includes('Create session'))).click();"
)
time.sleep(0.5)
alert = d.find_elements(By.CSS_SELECTOR, "[role='alert']")
check("host validation blocks empty title",
      len(alert) > 0 and "at least 3 characters" in alert[0].text.lower(),
      alert[0].text if alert else "no alert")

# fill and submit — venue is a unique string so check-in can be matched to it
set_value("input[maxlength='60']", "Sunrise mobility — Lekki")
set_value("textarea", "Easy mobility hour on the lawn. Bring a mat and water.")
set_value("input[maxlength='80']", "Lekki Phase 1 Lawn")
time.sleep(0.3)
d.execute_script(
    "([...document.querySelectorAll('button')].find(b => b.innerText.includes('Create session'))).click();"
)
time.sleep(2.0)

url = d.current_url
check("host redirects to detail", "/app/sessions/host-" in url, url)
host_id = url.rstrip("/").split("/")[-1]
body = low()
check("detail shows hosted title", "sunrise mobility — lekki" in body)
check("detail shows organiser hint", "you're the organiser" in body)
check("detail chat starts empty", "no messages yet" in body)
check("detail has check-in link", d.find_elements(By.CSS_SELECTOR, "a[href^='/app/checkin']") != [])

# Sessions list: 9 cards, hosted first
go("/app/sessions")
count = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
)
check("sessions = 9 cards after hosting", count == 9, str(count))
first = d.execute_script(
    "return document.querySelector(\"a[href^='/app/sessions/'] h4\").innerText"
)
check("hosted session listed first", "sunrise mobility" in first.lower(), first)

# Free filter now 5 (hosted session cost 0)
free = d.find_elements(By.XPATH, "//button[contains(., 'Free')]")
d.execute_script("arguments[0].click();", free[0])
time.sleep(0.6)
free_count = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
)
check("sessions free filter = 5 after hosting", free_count == 5, str(free_count))

# Joined filter includes it (host auto-joined)
joined = d.find_elements(By.XPATH, "//button[contains(., 'Joined')]")
d.execute_script("arguments[0].click();", joined[0])
time.sleep(0.6)
joined_count = d.execute_script(
    "return document.querySelectorAll(\"a[href^='/app/sessions/'] h4\").length"
)
check("sessions joined filter = 3 after hosting", joined_count == 3, str(joined_count))

# Discover finds it
go("/app/discover", 3.0)
d.find_element(By.ID, "discover-q").send_keys("Sunrise mobility")
time.sleep(1.0)
found = d.execute_script(
    "return document.body.innerText.toLowerCase().includes('sunrise mobility')"
)
check("discover finds hosted session", found)

# Weekly plan places it
go("/app/plans")
check("plan includes hosted session", "sunrise mobility" in low())
check("plan ring still 3/4", re.search(r"\b3/4\b", text()) is not None)

# Home surfaces it
go("/app")
check("home includes hosted session", "sunrise mobility" in low())

# Check-in resolves it — run a real scan; the done panel prints the session's
# venue, and the venue string is unique to the hosted session.
go(f"/app/checkin?s={host_id}", 2.6)
check(
    "check-in resolves hosted session",
    d.find_elements(By.XPATH, "//button[contains(., 'Scan QR code')]") != [],
    low()[:200],
)
d.execute_script(
    "([...document.querySelectorAll('button')].find(b => b.innerText.includes('Scan QR code'))).click();"
)
time.sleep(2.6)
body = low()
check("check-in scans hosted session", "checked in" in body and "lekki phase 1 lawn" in body, body[:300])

print(f"\n{PASS} passed, {FAIL} failed")
d.quit()
raise SystemExit(1 if FAIL else 0)
