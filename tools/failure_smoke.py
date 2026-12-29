"""Exercise thermal cutout, hydraulic failure and a roadside tow on a mobile viewport."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin):
    page = browser.new_page(viewport={"width": 812, "height": 390}, is_mobile=True, has_touch=True)
    page.set_default_timeout(240000)
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e, flush=True)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(origin + "?gq=low&notraffic&noped", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("window.__boot?.ready && __XM.ready && window.__shop && __ST.brakes && __ST.mechanics && !document.getElementById('ldr')")
    # Modify only this disposable browser context's checkpoint.
    print(browser.version, run("__boot.version"), flush=True)
    effects = run("""()=>{
        const shop=__shop.shop,key='lytkarino.workshop.v1';
        if(!shop.save())throw Error('failed to create checkpoint');
        const original=localStorage[key],save=JSON.parse(original),v=save.bank[0].sim;
        v.care.temperature=101;v.care.started=true;v.care.oilTemp=116;
        v.modules.motor.wear=.85;v.modules.belt.wear=.82;
        v.fluids.coolant.hole=.6;v.fluids.coolant.x=.46;
        v.fluids.oil.hole=.75;v.fluids.oil.x=-.35;
        localStorage[key]=JSON.stringify(save);
        if(!shop.resume())throw Error('failed to load checkpoint');
        localStorage[key]=original;
        __G.setChase(true);
        const s=__ST;
        s.on=true;
        for(let j=0;j<60;j++)__PHY.step(1/60);
        window.__PHYHOLD=true;
        const cloud=__G.S.getObjectByName('failurePlumes');
        const t=cloud.geometry.attributes.tint;
        let types=new Set();
        for(let i=0;i<cloud.geometry.instanceCount;i++)types.add(t.getX(i).toFixed(2));
        return [s.steam,s.oilSmoke,s.exhaustSmoke,s.bearingKnock,types.size,cloud.visible];
    }""")
    print("Steam, hot oil, exhaust, knock, cloud types and visibility", effects, flush=True)
    assert min(effects[:4]) > 0 and effects[4:] == [3, True]
    wait("__G.S.getObjectByName('failurePlumes').material.version>=0 && __G.chase")
    run("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
    assert run("""()=>{
        const m=__G.S.getObjectByName('failurePlumes');
        return __G.R.properties.get(m.material).currentProgram!=null;
    }""")
    assert run("""()=>{
        window.__PHYHOLD=false;
        const shop=__shop.shop;
        if(!shop.resume())return false;
        __G.setChase(false);
        __PHY.step(1/60);
        return !__G.S.getObjectByName('failurePlumes').visible &&
            !__ST.steam&&!__ST.oilSmoke&&!__ST.exhaustSmoke&&!__ST.bearingKnock;
    }""")
    print("Plume shader and restore OK", flush=True)
    assert run("""()=>{
        const shop=__shop.shop, key='lytkarino.workshop.v1';
        if(!shop.save())return false;
        const save=JSON.parse(localStorage[key]),v=save.bank[save.current].sim;
        v.care.temperature=113;v.care.started=true;v.modules.belt.wear=1;
        localStorage[key]=JSON.stringify(save);
        if(!shop.resume())return false;
        const s=__ST;
        s.on=true;
        __PHY.step(1/60);
        return s.thermalLimit<.9 && s.thermalLimit>.65 && s.beltDrive===0;
    }""")
    wait("tourHud.innerText.includes('Тяга ограничена')")
    page.locator("#telemetry").tap()
    assert "Лимит тяги по нагреву" in page.locator("#gaugePanel").inner_text()
    page.locator("#closeGauges").tap()
    assert run("""()=>{
        for(let j=0;j<1200 && __ST.on;j++)__PHY.step(1/60);
        return !__ST.on && __ST.fluidOverheat && !__ST.thermalLimit;
    }""")
    wait("tourHud.innerText.includes('105')")
    print("Derating, shutdown and dashboard OK", flush=True)
    assert run("""()=>{
        const shop=__shop.shop,key='lytkarino.workshop.v1';
        if(!shop.save())return false;
        const save=JSON.parse(localStorage[key]),v=save.bank[save.current].sim;
        for(const id of ['brakeA','brakeB'])Object.assign(v.fluids[id],{hole:.6,level:0});
        localStorage[key]=JSON.stringify(save);
        if(!shop.resume())return false;
        __PHY.step(1/60);
        return __ST.brakeReserve===0;
    }""")
    wait("tourHud.innerText.includes('Отказ рабочих тормозов')")
    assert run("""()=>{
        __tour.mech.crash({cx:1,cz:0,nx:-1,nz:0,speed:21});
        for(let j=0;j<300;j++)__PHY.step(1/60);
        return __ST.onRoof && __ST.free && __shop.shop.canTow();
    }""")
    wait("tourHud.innerText.includes('Эвакуатор')")
    balance = run("__shop.shop.cash")

    def call():
        page.locator("#bRing").tap()
        page.locator("#ring button").filter(has_text="Эвакуатор").tap()
        wait("roadside.open")
        assert run("roadside.scrollWidth<=roadside.clientWidth+1 && roadside.getBoundingClientRect().bottom<=innerHeight")

    call()
    page.locator("#roadside button").first.tap()
    assert run("__ST.onRoof && !roadside.open && __shop.shop.cash") == balance
    page.set_viewport_size({"width": 390, "height": 844})
    call()
    page.locator("#roadside button").last.tap()
    wait("!roadside.open && !__ST.free && __ST.epb")
    assert run("__shop.shop.cash") == balance-1500
    assert run("""()=>{
        const s=__ST,a=JSON.parse(localStorage['lytkarino.workshop.v1']);
        return !s.on && !s.roll && !s.onRoof && !s.brakeReserve && s.modules.belt.wear===1 &&
            a.wallet===__shop.shop.cash && a.bank[0].sim.fluids.brakeA.hole===.6;
    }""")
    assert not errors, errors[:4]
    print("Brake failure, rollover, cancel, tow, payment and saved damage OK", flush=True)
    page.close()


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
