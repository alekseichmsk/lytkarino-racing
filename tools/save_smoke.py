"""Check separate manual and automatic trips across a real mobile WebGL reload."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin):
    page = browser.new_page(viewport=dict(width=812, height=390), has_touch=True, is_mobile=True)
    page.set_default_timeout(240_000)
    errors = []
    page.on("pageerror", lambda error: (errors.append(str(error)), print(error, flush=True)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    run, wait = page.evaluate, page.wait_for_function

    def tap(action):
        page.locator(f'#workshop button[data-a="{action}"]').tap()

    def ready():
        wait("window.__boot?.ready && window.__shop && __XM.ready && __ST.brakes && __ST.mechanics && !document.getElementById('ldr')")
        assert run("!!__boot.version")
        print(browser.version, run("[__boot.version,__ST.x,__ST.z,__WX.w,__ST.brakes[0].damage]"), flush=True)

    page.goto(origin + "?gq=low&notraffic", wait_until="domcontentloaded")
    ready()
    assert run("""() => {
        __WX.w=3;
        __PHY.step(1/60);
        __ST.brakes[0].damage=.39;
        return __shop.open();
    }""")
    tap("t5")
    tap("save")
    assert run("document.querySelector('#workshop [role=status]').innerText.includes('Поездка сохранена')"), errors
    manual = run("JSON.parse(localStorage['lytkarino.x5.condition.v1'])")
    assert manual["garage"]["surface"]["snow"]["time"] > 0
    run("__ST.brakes[0].damage=.57")
    tap("close")
    auto = run("JSON.parse(localStorage['lytkarino.workshop.v1'])")
    assert auto["version"] == 2 and auto["bank"][0]["sim"]["brakes"][0]["damage"] == .57
    assert run("""() => {
        __ST.brakes[0].damage=.61;
        window.dispatchEvent(new PageTransitionEvent('pagehide'));
        const saved=JSON.parse(localStorage['lytkarino.workshop.v1']);
        return saved.bank[0].sim.brakes[0].damage===.61;
    }""")
    print("Manual slot, workshop exit and pagehide saved", flush=True)
    page.reload(wait_until="domcontentloaded")
    ready()
    wait("__WX.w===3 && __ST.brakes[0].damage===.61")
    assert run("__ST.epb && !__ST.on && !__ST.parkSkipped && __shop.open()")
    tap("t5")
    tap("load")
    assert run("__ST.brakes[0].damage===.39 && __WX.w===3 && !__ST.parkSkipped")
    tap("resume")
    assert run("__ST.brakes[0].damage===.61 && __WX.w===3 && !__ST.parkSkipped")
    assert not errors, errors[:4]
    print("WebGL reload and both mobile restore actions OK", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    args = parser.parse_args()
    ThreadingHTTPServer.request_queue_size = 128
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                smoke(browser, f"http://127.0.0.1:{server.server_port}/")
                browser.close()
        finally:
            server.shutdown()
