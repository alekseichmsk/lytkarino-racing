"""Run an isolated WebGL drive with Python Playwright and a local Chromium."""
import argparse
import json
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def drive(browser, output, mobile, preset):
    width, height = (812, 390) if mobile else (1024, 600)
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=mobile, has_touch=mobile)
    page.set_default_timeout(180000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.goto(f"http://127.0.0.1:{server.server_port}/?on&night&snow&wip=0&notraffic&perf&gq={preset}",
              wait_until="domcontentloaded")
    page.wait_for_function("""window.__G?.XM?.cabOk && __G.XM.ready && window.__WX?.ws
      && __ST.brakes && __WX.t>.3 && !document.getElementById('ldr')""")
    page.locator("#telemetry").click()
    assert "боковин" in page.locator("#gaugePanel").inner_text().lower()
    page.locator("#telemetry").click()
    # Inject an isolated failure. The repair action must also work without a crash.
    page.evaluate("()=>{__WX.linkDamage=1}")
    page.locator("#restoreCar").click()
    assert page.evaluate("()=>__WX.linkDamage===0 && document.getElementById('restoreCar').hidden")
    page.locator("#bRing").click()
    for name in ["Окно водителя", "Гроза и метель", "Руль и сиденье", "Закрыть"]:
        page.locator("#ring button").filter(has_text=name).click()
    result = page.evaluate("""()=>{
      const s=__ST;
      s.x=72.55;s.z=-92;s.v=s.vx=s.vz=0;
      for(let i=0;i<108;i++)__PHY.step(1/60);
      const covered=[s.tunnel,__WX.fall,s.snowDepth,s.windowGap];
      s.z=-110;
      for(let i=0;i<9;i++)__PHY.step(1/60);
      __G.setChase(true);
      return {covered, snowfall:__WX.fall, storm:s.blizzard,
              webGL:__G.R.getContext().getParameter(7938), profile:window.__PFS};
    }""")
    assert result["covered"] == [1, 0, 0, 1], result
    assert result["snowfall"] > 0 and result["storm"] > 0
    page.wait_for_function("__G.chase")
    page.add_style_tag(content="#perfHud{display:none!important}")
    page.screenshot(path=str(output / "snow-night.png"))
    page.keyboard.press("y")
    page.wait_for_function("__WX.w===4 && __ST.frozenSlush>0")
    for _ in range(3):
        page.keyboard.press("y")
    page.wait_for_function("__WX.w===2 && __ST.rainfall>.1")
    result["thaw"] = page.evaluate("()=>__ST.slush")
    assert result["thaw"] > 0
    page.screenshot(path=str(output / "rain-night.png"))
    if mobile:
        page.set_viewport_size({"width": 390, "height": 844})
        page.locator("#bRing").tap()
        assert page.evaluate("()=>{const r=document.querySelector('#ring');return r.scrollWidth<=r.clientWidth+1}")
        page.screenshot(path=str(output / "menu.png"))
    assert not errors, errors
    print(json.dumps(result, ensure_ascii=False, indent=2))
    page.close()


def service_drive(browser, output, mobile, preset):
    width, height = (812, 390) if mobile else (1024, 600)
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=mobile, has_touch=mobile)
    page.set_default_timeout(150000)
    errors = []

    def error(msg):
        errors.append(str(msg))
        print(str(msg)[:1600], flush=True)

    page.on("pageerror", error)
    page.on("console", lambda msg: error(msg.text) if msg.type == "error" else None)
    page.goto(f"http://127.0.0.1:{server.server_port}/?on&snow&plow&wip=4&gq={preset}",
              wait_until="domcontentloaded")
    page.wait_for_function("""window.__G?.XM?.cabOk && __G.XM.ready && __ST.brakes
        && __WX.t>.45 && !document.getElementById('ldr') && __traffic.cars.some(a=>a.plow)""")
    read = """()=>{
        const a=__traffic.cars.find(a=>a.plow), s=__ST;
        const u=__SC.getObjectByName('Packed snow').material.uniforms;
        return {truck:[a.x,a.z,a.v,a.h,a.travel], x:s.x, z:s.z, cut:s.clearedRoad, salt:s.brine,
          grip:s.grip, depth:s.snowDepth, map:u.serviceTile.value.z,
          model:__SC.getObjectByName('Winter service')?.count,
          wheels:__SC.getObjectByName('Service wheels')?.count, blade:a.lowered,
          api:__G.R.getContext().getParameter(7938)};
    }"""
    first = page.evaluate(read)
    print('initial', json.dumps(first), flush=True)
    page.screenshot(path=str(output / 'follow.png'))
    assert first['map'] > 0 and first['cut'] > .7 and first['blade'], first
    assert first['model'] == 1 and first['wheels'] == 4, first
    page.evaluate('()=>__G.setChase(true)')
    page.wait_for_function('__G.chase')
    page.screenshot(path=str(output / 'chase.png'))
    page.locator('#telemetry').click()
    panel = page.locator('#gaugePanel')
    assert 'реагента' in panel.inner_text().lower()
    panel.get_by_text('Действие реагента').evaluate("el=>el.scrollIntoView({block:'center'})")
    page.screenshot(path=str(output / 'dashboard.png'))
    page.locator('#telemetry').click()
    after = page.evaluate(read)
    assert after['truck'][4] > first['truck'][4] and after['salt'] > 0, after
    print('moving', json.dumps(after), flush=True)
    # Advance the parked car, keeping traffic still to inspect snow accumulation.
    zones = page.evaluate('''()=>{
        for(let i=0;i<60*30;i++)__PHY.step(1/60);
        return [__ST.roofSnow,...__ST.snowPanels.map(p=>p.snowCover)];
    }''')
    print('snow zones', zones, flush=True)
    assert zones[0] > zones[1] > zones[2] and max(zones[3:]) < zones[0], zones
    page.wait_for_function('__ST.roofSnow>.7')
    page.screenshot(path=str(output / 'parked.png'))
    page.locator('#telemetry').click()
    panel.get_by_text('Снег на кузове').evaluate("el=>el.scrollIntoView({block:'center'})")
    page.screenshot(path=str(output / 'panels.png'))
    page.locator('#telemetry').click()
    hot = page.evaluate('''()=>{
        for(let i=0;i<60*175;i++)__PHY.step(1/60);
        return [__ST.oilC,__ST.roofSnow,...__ST.snowPanels.map(p=>p.snowCover)];
    }''')
    print('oil and warm snow zones', hot, flush=True)
    assert hot[0] > 60 and hot[1] > .9 and hot[2] < .15, hot
    page.screenshot(path=str(output / 'hot.png'))
    page.keyboard.press('y')
    page.wait_for_function('__WX.w===4 && __traffic.cars.some(a=>a.plow&&!a.lowered)')
    page.keyboard.press('y')
    page.wait_for_function('__WX.w===0 && __ST.clearedRoad===0 && __ST.brine===0')
    assert not errors, errors
    print('ice, thaw and console OK', flush=True)
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", help="Executable path, defaults to Playwright Chromium")
    parser.add_argument("--plow", action="store_true")
    parser.add_argument("--mobile", action="store_true")
    parser.add_argument("--preset", choices=["low", "medium", "high", "ultra", "max"], default="low")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    output = args.output or Path(tempfile.mkdtemp(prefix="vehicle-"))
    output.mkdir(exist_ok=True, parents=True)
    print(output, flush=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalFiles, directory=str(root))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=args.chromium,
                    args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
                (service_drive if args.plow else drive)(browser, output, args.mobile, args.preset)
                browser.close()
        finally:
            server.shutdown()
