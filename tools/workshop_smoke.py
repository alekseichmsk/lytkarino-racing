"""Reproduce the mobile workshop flow against the actual game and WebGL assets."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=812, height=390), has_touch=True, is_mobile=True)
    page.set_default_timeout(180_000)
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e, flush=True)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    page.goto(origin + "?shop&gq=low&chase&telemetry&rain=1&notraffic", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("window.__shop?.active && __XM.ok && window.__fleetShapes?.length && __ST.brakes")

    def tap(*actions):
        for action in actions:
            page.locator(f'#workshop button[data-a="{action}"]').tap()

    def photo(name):
        page.screenshot(path=output / f"{name}.jpg", quality=90)

    def require(expr):
        assert run(expr), (expr, run("document.querySelector('#workshop [role=status]').innerText"), errors[:2])

    require("__shop.shop.cash===300000 && !__ST.on && __ST.epb")
    photo("garage")
    run("window.before=__XM.root.getObjectByName('Body_2').geometry")
    for action in ["doorL", "doorR", "hatch"]:
        tap(action)
        wait(f"__G.body.getObjectByName('{action}')?.children.length>0")
    tap("cap")
    require("__shop.shop.cap && __XM.root.getObjectByName('Body_2').geometry===before")
    tap("t1", "l1", "wheel")
    wait("!__XM.wheels[0].sp.visible")
    run("__ST.brakes[0].wear=.82;__ST.brakes[1].wear=.73;__ST.brakes[0].discWear=.58")
    tap("buy-pad", "buy-pad")
    require("__shop.shop.cash===298300 && !__ST.brakes[0].wear && __ST.brakes[1].wear>.7 && __ST.brakes[0].discWear>.57")
    tap("close")
    require("__shop.active && __shop.shop.off===0")
    photo("wheel")
    tap("wheel", "l0", "t2", "l2", "motor")
    wait("__ST.engineOut && __G.body.getObjectByName('X5_motor').position.x>1.6")
    photo("engine")
    tap("buy-engine", "buy-engine", "motor", "l0", "t5", "save")
    require("!!JSON.parse(localStorage.getItem('lytkarino.x5.condition.v1')).garage.world")
    tap("t4")
    require("""document.querySelectorAll('#serviceList button[data-a^="car-"]').length===5 &&
        ['205 / 205 мм','245 / 265 мм','Сзади барабаны','Диски и рекуперация'].every(
         text=>document.querySelector('#serviceList').innerText.includes(text))""")
    require("serviceList.scrollWidth<=serviceList.clientWidth+1")
    photo("profiles")
    tap("car-4", "car-4")
    wait("__ST.vehicle?.ev && __ST.mass===1810 && __G.body.getObjectByName('Электрокар')?.visible")
    require("__shop.shop.cash===36300 && !__ST.brakes[1].wear && !__XM.root.parent.visible")
    photo("electric")
    page.set_viewport_size(dict(width=390, height=844))
    wait("innerWidth<innerHeight")
    require("""[...document.querySelectorAll('#workshop nav button,#workshop aside header button')].every(b=>{
      const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
    })""")
    require("serviceList.scrollWidth<=serviceList.clientWidth+1")
    photo("portrait")
    tap("close")
    page.keyboard.press("Enter")
    wait("__ST.on && __ST.vehicle.ev")
    page.keyboard.down("w")
    wait("Math.abs(__ST.v)>1 && __ST.charge<1")
    require("__WX.w===1 && __ST.casings[0].width===225/275 && __ST.casings[2].width===235/275")
    page.keyboard.up("w")
    page.keyboard.down("s")
    wait("Math.abs(__ST.v)<.1")
    page.keyboard.up("s")
    page.keyboard.press("9")
    wait("__shop.active")
    tap("t5", "load")
    wait("!__ST.vehicle && __XM.root.parent.visible")
    require("__shop.shop.cash===36300 && __ST.brakes[1].wear>.7 && __shop.shop.current===0")
    tap("close")
    require("!__shop.active && __shop.shop.save()")
    wait("window.__PLY?.ready")
    page.keyboard.press("f")
    wait("__PLY.foot && !__PLY.seq && __PLY.near()")
    page.locator("#plyUI button").filter(has_text="Осмотр").tap()
    wait("__shop.active && __PLY.foot")
    tap("close")
    page.keyboard.press("f")
    wait("!__PLY.foot && !__PLY.seq")
    print("WebGL mobile workshop, panels, lift, wheel, engine, EV, road, save, restore, walk OK", flush=True)
    print("frame metrics", run("__ST.frameStats"), flush=True)
    assert not errors, errors[:4]
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                smoke(browser, f"http://127.0.0.1:{server.server_port}/", args.output)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
