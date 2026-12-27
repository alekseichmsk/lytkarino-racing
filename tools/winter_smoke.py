"""Drive the free-roam winter preset in mobile WebGL, then restore manual controls."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True)
    page.set_default_timeout(120_000)
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e, flush=True)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(origin+"?winterdrive&gq=low&wip=0&notraffic", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("""window.__G?.XM?.cabOk && __G.XM.ready && window.__WX?.ws
         && __ST.brakes && __WX.t>.3 && !document.getElementById('ldr')""")

    def preset():
        page.locator("#bRing").tap()
        page.locator("#ring button").filter(has_text="Зимний выезд").tap()

    def photo(name):
        page.screenshot(path=output / f"{name}.jpg", quality=91)

    print(run("[__G.R.getContext().getParameter(7938),__WX.w,__WX.wm,__ST.winterDrive,__G.chase,__ST.on]"))
    assert run("__ST.winterDrive && __G.chase && __WX.w===3 && __WX.wm===4 && __ST.on")
    photo("start")
    result = run("""()=>{
      const s=__ST;
      __G.K.KeyW=true;
      let outside=false,covered=false,maxRut=0;
      for(let i=0;i<255;i++){
        __PHY.step(1/60);
        if(!s.roofCover&&s.snowDepth>0&&__WX.fall>0)outside=true;
        if(s.roofCover&&!s.snowDepth&&!__WX.fall)covered=true;
        maxRut=Math.max(maxRut,s.snowPacked);
      }
      __G.K.KeyW=false;
      return [s.v,s.winterTime,s.flurry,s.blizzard,outside,covered,maxRut]
    }""")
    print(result)
    speed, _, fall, squall, outside, covered, rut = result
    assert speed>1 and fall>.55 and squall>.4 and outside and covered and rut>0
    photo("drive")
    page.locator("#bCam").tap()
    wait("!__G.chase && __ST.winterDrive")
    photo("cabin")
    preset()
    assert run("!__ST.winterDrive && !__ST.bendLook && __WX.w===0 && __WX.wm===0")
    preset()
    page.keyboard.press("y")
    wait("!__ST.winterDrive && __WX.w===4 && !__ST.snowPolish")
    preset()
    page.keyboard.press("t")
    wait("!__ST.winterDrive && __WX.w===4")
    assert not errors, errors[:4]
    print("winter drive, cabin, touch toggle, weather and time overrides OK")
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
