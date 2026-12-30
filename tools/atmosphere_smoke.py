"""Force the full air effects path even on slow software WebGL."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=940, height=440), has_touch=True, is_mobile=True)
    page.set_default_timeout(180_000)
    errors = []

    def fail(text):
        print(text[:2000], flush=True)
        errors.append(text)

    page.on("pageerror", lambda e: fail(str(e)))
    page.on("console", lambda m: fail(m.text) if m.type == "error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset", JSON.stringify({
         preset:"low",gv:5,dres:0,cap:1,grade:0,mir:0
    }))""")
    page.goto(origin+"?winterdrive&notraffic&beam=2", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("""window.__G?.XM?.cabOk && __G.XM.ready && window.__WX?.ws
         && __ST.brakes && __WX.t>.3 && !document.getElementById('ldr')""")

    def photo(name):
        page.screenshot(path=output / f"{name}.jpg", quality=94)

    print(run("""()=>{
      const s=__ST,air=__WX.air;
      for(let i=0;i<320;i++)__PHY.step(1/60);
      return [__G.R.getContext().getParameter(7938),__DRS.level,air.mist.visible,
        air.mist.geometry.instanceCount,s.blizzard,s.x,s.z]
    }"""))
    wait("__WX.air.mist.visible && __WX.air.mist.material.uniforms.gust.value>.6")
    assert run("__DRS.level===0 && __WX.air.mist.geometry.instanceCount===8")
    photo("mist")
    page.locator("#bCam").tap()
    wait("!__G.chase")
    photo("low")
    page.locator("#bRing").tap()
    page.locator("#ring button").filter(has_text="Фары").tap()
    page.locator("#ring button").filter(has_text="Закрыть").tap()
    wait("__WX.air.mist.material.uniforms.highBeam.value===1")
    photo("high")
    page.keyboard.press("l")
    wait("!__WX.air.mist.material.uniforms.power.value")
    photo("off")
    page.locator("#bCam").tap()
    page.keyboard.press("l")
    wait("__G.chase && __WX.air.mist.material.uniforms.power.value>0")
    print(run("""()=>{
      __G.K.KeyW=true;
      for(let i=0;i<112;i++)__PHY.step(1/60);
      __G.K.KeyW=false;
      return [__ST.v,__ST.snowDepth,__ST.roofCover,__ST.winterTime]
    }"""))
    wait("__WX.air.trails.visible && __WX.air.trails.geometry.instanceCount>0")
    print(run("[__WX.air.trails.geometry.instanceCount,__ST.v]"))
    photo("powder")
    page.keyboard.press("y")
    wait("__WX.w===4 && !__WX.air.trails.visible && !__WX.air.mist.visible")
    run("__tour.c.mist=true")
    wait("__WX.air.mist.visible")
    assert not errors, errors[:2]
    print("winter fog, dipped/high/off beams, moving powder and manual fog OK", flush=True)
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
