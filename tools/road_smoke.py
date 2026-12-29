"""Wet asphalt, traffic spray on the BMW glass and a braked pass over wet tracks."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output, portrait=False):
    width,height=(390,844) if portrait else (940,440)
    page=browser.new_page(viewport={"width":width,"height":height},has_touch=True,is_mobile=True)
    page.set_default_timeout(120000)
    errors=[]

    def fail(message):
        errors.append(str(message))
        print(str(message)[:500],flush=True)

    page.on("pageerror",fail)
    page.on("console",lambda m:fail(m.text) if m.type=="error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    page.goto(origin+"?streets&rain=2&wip=0&notraffic",wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    print(run("""()=>{
      window.__PHYHOLD=true;
      window.steps=(n,callback)=>{
        window.__PHYIN=true;
        try{for(let i=0;i<n;i++){callback?.(i);__PHY.step(1/60)}}
        finally{window.__PHYIN=false}
      };
      steps(240);
      return [__G.R.getContext().getParameter(7938),__ST.x,__ST.z,__WX.w,__WX.wm,__ST.moisture];
    }"""))
    wait("__WX.ws.geometry.drawRange.count>0")
    assert run("__WX.w===2&&__WX.wm===0&&!__G.chase")
    page.screenshot(path=output/"rain.jpg",quality=90)
    print(run("""()=>{
      // Isolate a single passing car on the depth tile at Lenina. Stop
      // incoming rain so any new liquid on the glass must be wheel spray.
      __WX.glass.clear();__WX.w=0;__WX.fall=0;__ST.rainfall=0;__WX.liquidRate=0;
      __roadTraces.reset();
      const a={id:0,x:184,z:-133.7,h:-Math.PI/2,v:20,sin:-1,cos:0};
      __traffic.cars.push(a);
      const resolve=__traffic.resolve;
      __traffic.resolve=()=>{};
      try{steps(60,()=>{a.x-=a.v/60})}
      finally{__traffic.resolve=resolve;__traffic.cars.length=0}
      return [__roadTraces.count,__ST.moisture,__ST.v,__ST.z];
    }"""))
    wait("__WX.ws.geometry.drawRange.count>10",timeout=25000)
    print("spray",run("[__WX.ws.geometry.drawRange.count,__WX.wetGlass]"))
    page.screenshot(path=output/"spray.jpg",quality=93)
    assert run("__WX.liquidRate===0")
    # Pass through the hanging mist behind a car on a controlled wet strip.
    # Use the actual glass, automatic sensor and rendered blades.
    n=run("""()=>{
      __WX.glass.clear();__roadTraces.reset();__WX.wm=4;
      const p={x:0,z:0,h:0,v:20,moisture:0},lead={x:0,z:8,h:0,v:20};
      const strip={pool:()=>.85,fill:{x:1},displace(){}};
      for(let i=0;i<60;i++){
        p.z+=1/3;lead.z+=1/3;__roadTraces.step(p,[],[lead],strip,0,1/60);
      }
      return __roadTraces.mistCount;
    }""")
    assert 0<n<=48
    wait("__WX.ws.geometry.drawRange.count>10&&__WX.a>0",timeout=25000)
    print("wake only",run("[__WX.liquidRate,__WX.ws.geometry.drawRange.count,__WX.a]"))
    wait("__WX.cyc===0")
    run("__WX.wm=0;__roadTraces.reset()")
    run("__WX.single=true")
    wait("__WX.a>.14")
    page.screenshot(path=output/"wipe.jpg",quality=90)
    page.locator("#bCam").tap()
    wait("__G.chase")
    print(run("""()=>{
      __WX.w=2;
      __G.K.KeyW=true;steps(102);__G.K.KeyW=false;
      return [__ST.v,__roadTraces.count,__roadTraces.texture.version];
    }"""))
    wait("__roadTraces.count>100&&__roadTraces.texture.version>0")
    run("__G.K.KeyS=true;steps(23);__G.K.KeyS=false")
    wait("__G.S.getObjectByName('Tyre contact strips').geometry.drawRange.count>0")
    page.screenshot(path=output/"tracks.jpg",quality=93)
    # Check the actual render buffer before closing this isolated page.
    # Expire old particles, then spin just one wet wheel in both directions.
    pair=run("""()=>{
      const tyres=__PHY.tyres,g=__G.S.getObjectByName('Wheel spray').geometry;
      const p=g.attributes.position.array;
      __ST.windX=__ST.windZ=0;
      function plume(dir){
        tyres.reset();__WPT.tick(2);
        tyres.speed=18;
        Object.assign(tyres.wheels[0],{x:0,z:0,heading:0,rim:dir*18,film:1,splash:.031});
        __WPT.tick(1/60);
        let z=0,x=0,n=0;
        for(let i=0;i<p.length;i+=3)if(p[i+1]>0){n++;x+=p[i];z+=p[i+2];}
        return [n,x/n,z/n];
      }
      const pair=[plume(1),plume(-1)];
      // The fixture set a fully flooded tread. Do not transfer it to
      // a stationary vehicle teleported to another part of the map.
      tyres.reset();__WPT.tick(2);
      return pair;
    }""")
    assert all(q[0]>10 and q[1]>0 for q in pair) and pair[0][2]<0<pair[1][2],pair
    print("forward / reverse",pair)
    run("""()=>{
      const s=__ST;
      Object.assign(s,{x:72.55,z:-92,h:0,v:0,vx:0,vz:0,vl:0,r:0});
      steps(140);
    }""")
    covered=run("[__ST.roofCover,__WX.liquidRate,__PHY.tyres.wet,__ST.x,__ST.z]")
    print("shelter",covered)
    assert covered[:3]==[1,0,0],covered
    page.screenshot(path=output/"shelter.jpg",quality=93)
    assert not errors,errors[:2]
    print(width,height,"OK")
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
