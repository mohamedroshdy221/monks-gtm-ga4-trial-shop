"""
traffic_bot.py - synthetic shopper sessions for the Justlyrd Trial Shop.

Opens a real Chromium browser and plays realistic journeys through the LIVE site,
so data flows through the real GTM container into GA4 (and the BigQuery export).
Each session is a fresh browser context = a new user (new _ga cookie / client_id).

Setup (once):
    python3 -m venv .venv && source .venv/bin/activate
    pip install playwright
    playwright install chromium

Run:
    python3 tools/traffic_bot.py                 # 40 sessions, headless
    python3 tools/traffic_bot.py --sessions 80   # more data
    python3 tools/traffic_bot.py --show          # watch the browser
    python3 tools/traffic_bot.py --sessions 1 --show --scenario buyer   # one test run
    python3 tools/traffic_bot.py --sessions 1000 --workers 6           # bulk: ~6 browsers in parallel

Notes:
  - Never runs against /lab/ and never enables GTM Preview, so it looks like real traffic.
  - Consent mix: ~70% accept, ~20% reject, ~10% ignore the banner. Rejected / ignored
    sessions send cookieless pings only, so they won't appear as users in GA4 reports.
  - All visits come from your IP, so location/network reports will be one city.
"""
import argparse
import multiprocessing as mp
import random
import sys
import time

from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

BASE = "https://mohamedroshdy221.github.io/monks-gtm-ga4-trial-shop/"

PRODUCTS = ["JL-HD-001", "JL-HD-002", "JL-HD-003", "JL-HD-004",
            "JL-BA-001", "JL-AC-001", "JL-KT-001", "JL-GS-001"]
POPULAR = ["JL-HD-002", "JL-HD-003", "JL-HD-001", "JL-GS-001"]  # weighted favourites
CATEGORIES = ["Home%20Decor", "Bathroom", "Accessories", "Kids%20%26%20Toys", "Gift%20Sets"]

# Traffic sources (UTM-tagged landing URLs) -> fills Acquisition reports
SOURCES = [
    ("", 30),                                                                     # direct
    ("utm_source=google&utm_medium=cpc&utm_campaign=winter_gifts", 20),
    ("utm_source=instagram&utm_medium=social&utm_campaign=new_colours", 20),
    ("utm_source=facebook&utm_medium=paid_social&utm_campaign=winter_gifts", 10),
    ("utm_source=newsletter&utm_medium=email&utm_campaign=december_drop", 10),
    ("utm_source=tiktok&utm_medium=social&utm_campaign=home_decor_reels", 10),
]
LANDINGS = [("index.html", 50), ("shop.html", 20), ("product", 20), ("category", 10)]

SCENARIOS = [  # name, weight
    ("bounce", 25),
    ("browser", 25),
    ("cart_abandoner", 20),
    ("checkout_abandoner", 10),
    ("buyer", 20),
]

DEVICES = [
    # (label, viewport, user agent, is_mobile, weight)
    ("desktop", {"width": 1440, "height": 900},
     "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", False, 45),
    ("mobile", {"width": 390, "height": 844},
     "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", True, 45),
    ("tablet", {"width": 820, "height": 1180},
     "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", True, 10),
]


def pick(options):
    items, weights = zip(*options)
    return random.choices(items, weights=weights, k=1)[0]


SPEED = 1.0  # --fast sets this to 0.5


def think(lo=1.5, hi=5.0):
    """Human-ish pause. Also lets GA4 count engagement time."""
    time.sleep(random.uniform(lo, hi) * SPEED)


def scroll_some(page):
    for _ in range(random.randint(1, 3)):
        page.mouse.wheel(0, random.randint(300, 900))
        time.sleep(random.uniform(0.4, 1.2))


def landing_url():
    land = pick(LANDINGS)
    if land == "product":
        path = "product.html?id=" + random.choice(POPULAR)
    elif land == "category":
        path = "shop.html?category=" + random.choice(CATEGORIES)
    else:
        path = land
    utm = pick(SOURCES)
    if utm:
        path += ("&" if "?" in path else "?") + utm
    return BASE + path


def handle_consent(page):
    choice = pick([("accept", 70), ("reject", 20), ("ignore", 10)])
    try:
        page.wait_for_selector("#consent-banner", state="visible", timeout=4000)
        think(0.8, 2.5)
        if choice == "accept":
            page.click("#c-accept")
        elif choice == "reject":
            page.click("#c-reject")
        else:  # user ignores it: hide it without a choice (no consent update is sent)
            page.evaluate("JL.hideConsent()")
    except PWTimeout:
        pass
    return choice


def click_product_card(page):
    cards = page.locator("a.card")
    n = cards.count()
    if not n:
        return False
    cards.nth(random.randrange(n)).click()
    page.wait_for_load_state("domcontentloaded")
    return True


def goto(page, path):
    page.goto(BASE + path, wait_until="domcontentloaded")


def add_current_product(page):
    colors = page.locator("#color option")
    if colors.count() > 1 and random.random() < 0.5:
        page.select_option("#color", index=random.randrange(colors.count()))
        think(0.5, 1.5)
    if random.random() < 0.2:
        page.fill("#qty", str(random.randint(2, 3)))
    page.click("#add")
    think(1, 3)


def view_some_products(page, how_many):
    for _ in range(how_many):
        if random.random() < 0.6:
            goto(page, "shop.html" if random.random() < 0.6 else "shop.html?category=" + random.choice(CATEGORIES))
            think(1, 3)
            scroll_some(page)
            if not click_product_card(page):
                goto(page, "product.html?id=" + random.choice(PRODUCTS))
        else:
            goto(page, "product.html?id=" + random.choice(PRODUCTS))
        think(2, 6)
        scroll_some(page)


def fill_cart(page):
    view_some_products(page, 1)
    add_current_product(page)
    if random.random() < 0.4:
        view_some_products(page, 1)
        add_current_product(page)


def cart_actions(page, coupon=False):
    goto(page, "cart.html")
    think(2, 5)
    rows = page.locator("tr[data-id]")
    if rows.count() and random.random() < 0.25:     # someone tweaks quantities
        row = rows.nth(random.randrange(rows.count()))
        row.locator("button.q[data-d='1']").click()
        think(0.8, 2)
        if random.random() < 0.5:
            row.locator("button.q[data-d='-1']").click()
            think(0.8, 2)
    if coupon:
        page.fill("#coupon", "WELCOME10")
        page.click("#coupon-form button")
        think(1, 2)


def checkout(page, finish=True):
    page.click("#to-checkout")
    page.wait_for_load_state("domcontentloaded")
    think(2, 5)
    page.fill("input[name=name]", "Test Shopper")
    page.fill("input[name=phone]", "010" + "".join(random.choices("0123456789", k=8)))
    gov = random.choice(["Cairo", "Giza", "Alexandria", "Other"])
    page.select_option("select[name=gov]", gov)
    page.fill("input[name=address]", "Demo street " + str(random.randint(1, 99)))
    ship = "standard_egypt" if gov in ("Alexandria", "Other") else random.choice(["standard_cairo", "standard_cairo", "express_cairo"])
    page.check(f"input[value={ship}]")
    think(1, 3)
    page.click("#shipping-form button[type=submit]")
    think(2, 4)
    if not finish and random.random() < 0.5:
        return  # drop off after shipping
    page.check("input[value=" + pick([("cod", 60), ("instapay", 30), ("card_demo", 10)]) + "]")
    page.click("#payment-form button[type=submit]")
    think(2, 4)
    if not finish:
        return  # drop off at review
    page.click("#place-order")
    page.wait_for_load_state("domcontentloaded")
    think(3, 6)


def newsletter(page):
    page.fill("#nl-email", f"shopper{random.randint(1000, 9999)}@example.com")
    page.click("#newsletter-form button")
    think(1, 2)


def run_session(browser, scenario=None, show=False):
    label, viewport, ua, mobile, _ = random.choices(DEVICES, weights=[d[4] for d in DEVICES], k=1)[0]
    ctx = browser.new_context(viewport=viewport, user_agent=ua, is_mobile=mobile,
                              has_touch=mobile, locale="en-US", timezone_id="Africa/Cairo")
    page = ctx.new_page()
    scenario = scenario or pick(SCENARIOS)
    url = landing_url()
    try:
        page.goto(url, wait_until="domcontentloaded")
        consent = handle_consent(page)
        think(2, 6)
        scroll_some(page)

        if scenario == "browser":
            view_some_products(page, random.randint(1, 3))
        elif scenario == "cart_abandoner":
            fill_cart(page)
            cart_actions(page)
        elif scenario == "checkout_abandoner":
            fill_cart(page)
            cart_actions(page)
            checkout(page, finish=False)
        elif scenario == "buyer":
            fill_cart(page)
            cart_actions(page, coupon=random.random() < 0.4)
            checkout(page, finish=True)

        if scenario != "bounce" and random.random() < 0.15:
            newsletter(page)

        think(2, 4)  # let the last hits flush before closing
        print(f"  ok   {scenario:<18} {label:<7} consent={consent:<6} {url.replace(BASE, '/')}", flush=True)
        return "ok"
    except Exception as e:  # keep going if one session breaks
        msg = str(e).splitlines()[0][:80]
        print(f"  FAIL {scenario:<18} {label:<7} {type(e).__name__}: {msg}", flush=True)
        return "offline" if "ERR_INTERNET" in msg or "ERR_NAME" in msg or "ERR_NETWORK" in msg or "ERR_CONNECTION" in msg else "fail"
    finally:
        ctx.close()


def worker(wid, n, base, scenario, show, speed):
    global BASE, SPEED
    BASE, SPEED = base, speed
    random.seed()  # independent randomness per process
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not show)
        done = attempts = 0
        while done < n and attempts < n * 2:
            attempts += 1
            print(f"[w{wid} {done + 1}/{n}]", end="", flush=True)
            result = run_session(browser, scenario, show)
            if result == "ok":
                done += 1
                if done % 25 == 0:  # recycle the browser to keep memory flat on long runs
                    browser.close()
                    browser = p.chromium.launch(headless=not show)
            elif result == "offline":  # connection dropped: wait instead of burning sessions
                print(f"[w{wid}] connection lost - waiting 30 s before retrying", flush=True)
                time.sleep(30)
            time.sleep(random.uniform(0.5, 2) * speed)
        print(f"[w{wid}] finished: {done}/{n} successful sessions", flush=True)
        browser.close()


def main():
    global BASE
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sessions", type=int, default=40)
    ap.add_argument("--workers", type=int, default=1, help="parallel browsers (4-6 is fine on a laptop)")
    ap.add_argument("--fast", action="store_true", help="halve the pauses (shorter engagement time)")
    ap.add_argument("--show", action="store_true", help="show the browser window")
    ap.add_argument("--scenario", choices=[s for s, _ in SCENARIOS], help="force one scenario")
    ap.add_argument("--base", default=None, help=argparse.SUPPRESS)
    args = ap.parse_args()

    if args.base:
        BASE = args.base if args.base.endswith("/") else args.base + "/"
    if "/lab/" in BASE:
        sys.exit("Refusing to send synthetic traffic to the lab.")
    speed = 0.5 if args.fast else 1.0
    workers = max(1, min(args.workers, args.sessions))

    print(f"Running {args.sessions} sessions with {workers} worker(s) against {BASE}")
    start = time.time()
    shares = [args.sessions // workers + (1 if i < args.sessions % workers else 0) for i in range(workers)]
    if workers == 1:
        worker(1, shares[0], BASE, args.scenario, args.show, speed)
    else:
        procs = [mp.Process(target=worker, args=(i + 1, n, BASE, args.scenario, args.show, speed)) for i, n in enumerate(shares)]
        for pr in procs:
            pr.start()
            time.sleep(2)  # stagger start-up
        for pr in procs:
            pr.join()
    mins = (time.time() - start) / 60
    print(f"Done in {mins:.1f} min. Check GA4 > Reports > Realtime now; standard reports fill in within 24-48 h.")


if __name__ == "__main__":
    main()
