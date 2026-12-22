"""Exercise a real X5 inspection, touch, ignition, part swap and save/load."""
import argparse
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def inspect(browser, origin, output, mode):
    mobile = mode != "desktop"
    width, height = (860, 390) if mobile else (1280, 760)
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=mobile,
                            has_touch=mobile)
    page.set_default_timeout(90000 if mode=="canvas" else 180000)
    errors = []
    page.on("pageerror", lambda e: (print(e,flush=True),errors.append(str(e))))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(origin + "?on&hood&gq=low" + (f"&render={mode}" if mobile else ""),
              wait_until="domcontentloaded")
    wait = page.wait_for_function
    run = page.evaluate

    def press(selector):
        button = page.locator(selector)
        button.tap() if mobile else button.click()

    def garage():
        run("__tour.open()")
        press('#tour nav button:nth-child(2)')

    wait('window.__bay?.active && __bay.angle===1 && __ST.brakes')
    assert run("__bay.selected==='motor' && __ST.on && __ST.epb && !__ST.v")
    assert page.locator("#bayStock").is_disabled()
    if mode != "canvas":
        wait("__G.S.getObjectByName('Fleet_NormalCar1')?.geometry.attributes.fleetPart && __XM.ok")
        assert run("""() => {
          const root=__G.body,hood=root.getObjectByName('HoodHinge'),m=__XM.root.getObjectByName('Body_2');
          window.before=__G.damage.original(m);
          return hood.rotation.x<-1 && m.geometry!==before && !__G.damage.removed.has('hood')
            && __G.S.getObjectByName('Fleet_Cop').geometry.attributes.fleetPart.count>1500;
        }""")
        print(mode, "X5 and traffic", run("__RND.getContext().getParameter(0x1F02)"), flush=True)
    else:
        assert run("!__XM.ok && document.querySelectorAll('#bayStage button').length===16")
    page.screenshot(path=output / f"hood-{mode}.jpg", quality=94)
    if mode == "canvas":
        press('#bayStage [data-item=battery]')
    else:
        x, y = run("""() => {
          const p=new THREE.Vector3(.52,1.034,1.566);
          __G.body.localToWorld(p);p.project(__bay.camera);
          return [innerWidth*(1+p.x)/2,innerHeight*(1-p.y)/2];
        }""")
        if mobile:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y)
    assert run("__bay.selected==='battery'")
    press('#bayPower')
    wait("!__ST.on && !document.querySelector('#bayPlus').disabled")
    press("#bayPlus")
    wait("__ST.modules.battery.plus && !document.querySelector('#bayPlus').disabled")
    assert run("__ST.startPower>1 && !__ST.modules.motor.plus")
    press('#bayList [data-item=motor]')
    press('#bayPlus')
    wait("__ST.motorFactor>1 && !document.querySelector('#bayPlus').disabled")
    press('#bayPower')
    wait('__ST.on && __ST.rpm>600 && !__ST.crank')
    if mobile:
        page.set_viewport_size(dict(width=390, height=830))
        wait("innerHeight>innerWidth")
        assert run("""[...document.querySelectorAll('#bayActions button,#bayClose,#bayPower')].every(b=>{
          const {top,bottom,left,right}=b.getBoundingClientRect();
          return top>=0 && bottom<=innerHeight+1 && left>=0 && right<=innerWidth+1
        })""")
        page.screenshot(path=output / f"portrait-{mode}.jpg", quality=92)
        page.set_viewport_size(dict(width=860, height=390))
        wait("innerWidth>innerHeight && document.querySelector('#bayClose').getBoundingClientRect().y<55")
        page.wait_for_timeout(350)
    press("#bayClose")
    wait("!__bay.active")
    assert run("__G.chase") == (mode == "canvas")
    if mode != "canvas":
        assert run("__XM.root.getObjectByName('Body_2').geometry===before && !__G.damage.removed.size")
    garage()
    press('#tour button:text-is("Сохранить авто")')
    print(mode, page.locator('#slotInfo').inner_text(), flush=True)
    assert run("JSON.parse(localStorage.getItem('lytkarino.x5.condition.v1')).modules.motor.plus")
    run("__ST.modules.motor.plus=false")
    press('#tour button:text-is("Загрузить авто")')
    wait("!__tour.paused && !__ST.on && __ST.modules.motor.plus && __ST.motorFactor>1")
    garage()
    press('#tour button:text-is("Под капот")')
    wait("__bay.angle===1")
    page.keyboard.press("Escape")
    wait("!__bay.active")
    page.keyboard.press("8")
    wait("__bay.angle===1")
    page.keyboard.press("8")
    wait("!__bay.active")
    print(mode, "inspection, touch/click, ignition, swap, load, garage, shortcuts OK", flush=True)
    assert not errors, errors[:3]
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--cases", nargs="+", default=["canvas", "safe", "desktop"])
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalFiles, directory=root)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                for mode in args.cases:
                    flags = ["--disable-dev-shm-usage"]
                    flags += ["--disable-webgl"] if mode == "canvas" else [
                        "--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
                    with pw.chromium.launch(executable_path=args.chromium, args=flags) as browser:
                        inspect(browser, f"http://127.0.0.1:{server.server_port}/", args.output, mode)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
