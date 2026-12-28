"""Night preset, controlled oncoming traffic, wet road, cabin and mobile controls."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output, portrait=False):
    dimensions=(390,844) if portrait else (940,440)
    page=browser.new_page(viewport=dict(zip(("width","height"),dimensions)),has_touch=True,is_mobile=True)
    page.set_default_timeout(150000)
    errors=[]

    def fail(text):
        errors.append(str(text))
        print(str(text)[:1500],flush=True)

    page.on("pageerror",fail)
    page.on("console",lambda m:fail(m.text) if m.type=="error" else None)
    if portrait:
        page.goto(origin+"?nightdrive",wait_until="domcontentloaded")
        run,wait=page.evaluate,page.wait_for_function
        wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
            &&__WX.t>.3&&!document.getElementById('ldr')&&__traffic.cars.length>0""")
        print(run("[__ST.nightDrive,__DRS.level,__traffic.cars.length,__G.chase,__ST.on]"))
        assert run("__ST.nightDrive && __WX.w===1 && __G.chase")
        page.locator("#bRing").tap()
        assert run("document.querySelector('#ring').scrollWidth<=document.querySelector('#ring').clientWidth+1")
        page.screenshot(path=output/"menu.jpg",quality=90)
        page.locator("#ring button").filter(has_text="Ночной город").tap()
        wait("!__ST.nightDrive && __WX.w===0")
        assert not errors,errors[:2]
        print("night traffic and portrait menu OK")
        page.close()
        return
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    page.goto(origin+"?nightdrive&notraffic&wip=0",wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')&&window.__fleetShapes?.length""")

    def photo(name):
        page.screenshot(path=output/f'{name}.jpg',quality=93)

    def menu(label):
        page.locator("#bRing").tap()
        page.locator("#ring button").filter(has_text=label).tap()

    print(run("[__G.R.getContext().getParameter(7938),__ST.nightDrive,__WX.w,__WX.wm,__G.chase,__ST.on]"))
    assert run("__ST.nightDrive&&__WX.w===1&&__WX.wm===4&&__G.chase&&__ST.on")
    run("""()=>{
      window.shaft=__SC.getObjectByName('Street light scattering');
      window.haze=__SC.getObjectByName('Road mist');
      window.outageDesc=Object.getOwnPropertyDescriptor(__tour,'outage');
    }""")
    wait("shaft.visible&&haze.visible&&shaft.geometry.instanceCount>0")
    print("rain mist",run("[haze.material.uniforms.density.value,shaft.geometry.instanceCount]"))
    assert run("shaft.geometry.instanceCount<=36&&shaft.material.uniforms.streetLamps.value===1")
    run("Object.defineProperty(__tour,'outage',{configurable:true,get:()=>true})")
    wait("!shaft.visible&&shaft.material.uniforms.streetLamps.value===0&&haze.visible")
    run("Object.defineProperty(__tour,'outage',outageDesc)")
    wait("shaft.visible&&shaft.material.uniforms.streetLamps.value===1")
    photo('chase')
    # Freeze motion only. The real lighting, shaders and cameras continue to run.
    run("""()=>{
      window.pool=__G.car.getObjectByName('Rear lamp reflections');
      window.rear=pool.material.uniforms;
      window.brakeState={};
      for(const key of ['moisture','brk','held','hillTime','hb','brokenLamps','roofCover'])
        brakeState[key]=__ST[key];
      window.__PHYHOLD=true;
      Object.assign(__ST,{moisture:1,brk:1,held:false,hillTime:0,hb:false,brokenLamps:0,roofCover:0});
    }""")
    wait("pool.visible&&rear.lamps.value.w===1&&rear.film.value===.74")
    assert run("""()=>{
      pool.geometry.computeBoundingBox();
      return pool.position.z+pool.geometry.boundingBox.max.z< -2.46 &&
        rear.lamps.value===__G.XM.L.lamps.value;
    }""")
    photo('wet-brakes')
    run("__ST.brokenLamps=4")
    wait("pool.visible&&rear.lampHealth.value.z===0&&rear.lampHealth.value.w===1")
    run("__ST.brokenLamps=12")
    wait("!pool.visible&&rear.lampHealth.value.w===0")
    run("__ST.brokenLamps=0;__ST.moisture=0")
    wait("pool.visible&&rear.film.value===0")
    photo('dry-brakes')
    run("__ST.brk=0")
    wait("!pool.visible&&rear.lamps.value.w===0")
    run("Object.assign(__ST,brakeState);window.__PHYHOLD=false")
    print("rear lights, wet/dry and damage OK",flush=True)
    print(run("""()=>{
      const s=__ST;
      window.nl=__SC.getObjectByName('Traffic lens glow');
      window.nr=__SC.getObjectByName('Rain streaks on asphalt');
      __traffic.playback=[{id:0,x:s.x-3.2,z:s.z-13,h:0,sin:0,cos:1,v:8},
        {id:1,x:s.x,z:s.z-20,h:Math.PI,sin:0,cos:-1,v:0,braking:true}];
      return [nl.count,nr.count,__fleetShapes[0].userData.lenses];
    }"""))
    wait("nl.count===4 && nr.count>0")
    photo('passing')
    page.locator("#bCam").tap()
    wait("!__G.chase && !pool.visible && nl.count===4 && __WX.ws.material.uniforms.trafficSource.value.w>0")
    print(run("__WX.ws.material.uniforms.trafficSource.value.toArray()"))
    photo("inside")
    run("__traffic.playback=null")
    wait("!nl.count && !__WX.ws.material.uniforms.trafficSource.value.w")
    photo("cabin")
    menu("Зимний выезд")
    wait("__ST.winterDrive&&!__ST.nightDrive&&__WX.w===3&&!nr.count")
    menu("Ночной город")
    wait("__ST.nightDrive&&!__ST.winterDrive&&__WX.w===1")
    menu("Ночной город")
    wait("!__ST.nightDrive&&__WX.w===0&&__WX.wm===0&&!nr.count")
    wait("!shaft.visible&&shaft.material.uniforms.streetLamps.value===0")
    menu("Ночной город")
    page.keyboard.press("y")
    wait("!__ST.nightDrive&&__WX.w===2")
    assert not errors,errors[:2]
    print("night drive, lamps, wet street, cabin and preset restore OK",flush=True)
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--portrait", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                smoke(browser, f"http://127.0.0.1:{server.server_port}/", args.output, args.portrait)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
