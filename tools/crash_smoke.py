"""Exercise two contacts, panel-only service and a save round trip in WebGL."""
import argparse
import base64
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=940, height=440), has_touch=True, is_mobile=True)
    page.set_default_timeout(240000)
    errors = []
    page.on('pageerror', lambda e: (errors.append(str(e)), print(str(e)[:500])))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""localStorage.setItem('x5gfxset',JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }));
    addEventListener('DOMContentLoaded',()=>{
      const create=MotorAudio.create;
      MotorAudio.create=(...args)=>{
        const audio=create(...args),hit=audio.collision;
        window.strikes=[];
        audio.collision=(e,...args)=>{strikes.push(e.speed);return hit(e,...args)};
        return audio;
      };
    })""")
    page.goto(origin+"?on&notraffic&noped&chase", wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    print(run("""()=>{
      const s=__ST,{XM,damage,R}=__G;
      window.__PHYHOLD=true;
      Object.assign(s,{h:0,vx:.7,vz:14,r:0});
      Impacts.strike(s,{cx:.97,cz:.54,nx:-1,nz:0,depth:.001,height:.78},'wall');
      s.v=s.vl=s.vx=s.vz=0;
      const paint=XM.paintDamage;
      if(s.crushMap||damage.cracked.size||paint.marks.length!==1||paint.marks[0].travel>=0)
        throw Error('Unexpected structural damage from glancing rub');
      window.coating=()=>{
        const m=XM.root.getObjectsByProperty('isMesh',true).find(o=>o.material.name==='CARPAINT');
        const uniforms=R.properties.get(m.material).uniforms;
        return uniforms?.scarActive.value?uniforms.scarMap.value.image.toDataURL():null;
      };
      return paint.marks;
    }"""))
    wait("!!coating()")
    # Render the exact same viewpoint twice, so camera motion, rain and
    # exposure cannot create a false difference between the two passes.
    def compare(view):
        result=run("""view=>{
          const {R,car,body,cam,RENDER,XM,damage}=__G;
          const lens=view==='side'?new THREE.PerspectiveCamera(40,940/440,.1,150):cam;
          if(view==='side'){
            lens.position.copy(car.localToWorld(new THREE.Vector3(3.5,1.18,0)));
            lens.lookAt(car.localToWorld(new THREE.Vector3(.97,.78,0)));
          }
          const read=()=>{
            RENDER(lens);
            const canvas=R.domElement;
            const out=document.createElement('canvas');
            out.width=canvas.width;out.height=canvas.height;
            const g=out.getContext('2d');
            g.drawImage(canvas,0,0);
            return [g.getImageData(0,0,out.width,out.height).data,out];
          };
          const hide=off=>{
            if(view==='side')XM.paintDamage.view(off?0:damage.revision);
            else damage.cracked.get('front').group.visible=!off;
          };
          hide(true);const [a]=read();
          hide(false);const [b,out]=read();
          let changed=0;
          for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>36)changed++;
          return [changed,out.toDataURL('image/png').split(',')[1]];
        }""",view)
        (output/(view+'.png')).write_bytes(base64.b64decode(result[1]))
        print(view,'changed pixels',result[0],flush=True)
        assert result[0]>25
    compare('side')
    assert run("!!__ST.diagnose().find(d=>d.id==='paint.2') && !__ST.diagnose().find(d=>d.id==='paint.3')")
    page.locator('#restoreCar').tap()
    wait("!coating() && !__XM.paintDamage.marks.length")
    print('Glancing damage, BMW paint material and repair OK')
    page.locator("#bCam").tap()
    wait("!__G.chase && !!window.strikes")
    print(run("[__G.R.getContext().getParameter(7938),__ST.x,__ST.z]"))
    # Synthetic barriers are scoped to this browser page and removed before rendering.
    print(run("""()=>{
      window.__PHYHOLD=true;
      const s=__ST,world=__COL;
      const k=Math.floor(s.x/world.C)+','+Math.floor(s.z/world.C),prev=world.S[k];
      function wall(a,b,vx,vz){
        Object.assign(s,{vx,vz,v:vz,vl:vx,h:0,r:0});
        world.S[k]=[{a:[s.x+a[0],s.z+a[1]],b:[s.x+b[0],s.z+b[1]],th:0}];
        try{world.resolve(1/60)}finally{world.S[k]=prev}
        return s.lastHit;
      }
      const nose=wall([-.15,2.44],[.15,2.44],0,25);
      const left=wall([.96,1.33],[.96,1.77],23,0);
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0});
      window.signature=()=>JSON.stringify([Array.from(s.crushMap||[]),s.hubs[0],s.jammed]);
      window.before=signature();
      window.glazing=()=>JSON.stringify(Array.from(__G.damage.cracked,([k,v])=>[k,v.sites]));
      window.panes=glazing();
      window.finishBefore=coating();
      if(!finishBefore||!__G.damage.cracked.has('front'))throw Error('Missing scars or cracks');
      return [nose,left,s.jammed,strikes,s.diagnose().map(q=>q.cause)];
    }"""))
    assert run("""strikes.length===2 && __ST.hubs[0]?.tie>0 && __ST.jammed===1 &&
        __ST.fluidCoolantRate>0 && !__G.damage.removed.size && !__G.damage.flying.length &&
        __ST.lastHit.leaks.includes('brakeA') && __ST.fluidBrakeA<1""")
    print('Two localized contacts, no torn parts')
    compare('glass')
    page.screenshot(path=output/'cabin.jpg',quality=92)
    page.keyboard.press('9')
    wait("__shop.active")
    def tap(*actions):
        for action in actions:
            page.locator(f'#workshop button[data-a="{action}"]').tap()
    assert run("""['Спереди','Слева','Ступица заклинила'].every(t=>serviceList.innerText.includes(t))""")
    page.locator('#serviceList article').filter(has_text='Спереди').first.scroll_into_view_if_needed()
    page.screenshot(path=output/'inspection.jpg',quality=94)
    tap("t6")
    assert run("""__ST.lastHit.newFaults.includes('fluid.brakeA') &&
        !__ST.lastHit.newFaults.includes('fluid.coolant') &&
        document.querySelectorAll('#damageBoard button').length===9 &&
        __ST.damageMap().fl.level===2 && __ST.damageMap().rr.level===2""")
    page.screenshot(path=output/'map.jpg',quality=94)
    tap("zone-fl")
    assert run("serviceList.innerText.includes('Ступица заклинила') && !serviceList.innerText.includes('Антифриз')")
    page.set_viewport_size(dict(width=390,height=844))
    wait("damageBoard.clientWidth===390")
    assert run("""[damageBoard,serviceList].every(e=>e.scrollWidth<=e.clientWidth+1) &&
        Array.from(damageBoard.querySelectorAll('button')).every(e=>{
            const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=36;
        })""")
    page.screenshot(path=output/'map-portrait.jpg',quality=94)
    wallet=run("__shop.shop.cash")
    page.locator('#serviceList article').filter(has_text='Ступица заклинила').locator('button').tap()
    assert run("""document.querySelector('[data-a=buy-arm]').classList.contains('located') &&
        document.querySelector('[data-a=w0]').classList.contains('chosen')""")
    page.set_viewport_size(dict(width=940,height=440))
    tap("t0","t6","zone-rr")
    assert run("serviceList.innerText.includes('Контур ПЛ / ЗП')")
    page.locator('#serviceList article').filter(has_text='Контур ПЛ / ЗП').locator('button').tap()
    assert run("document.querySelector('[data-a=buy-brakeA]').classList.contains('located')")
    assert run("__shop.shop.cash")==wallet
    tap("t5","save")
    assert run("JSON.parse(localStorage.getItem('lytkarino.x5.condition.v1')).hits.every(h=>h[7]===true)")
    # The repair estimate must be accessible from the affected pane.
    tap("t0","t6","zone-body")
    page.locator('#serviceList article').filter(has_text='Лобовое стекло').locator('button').tap()
    wait("document.querySelector('[data-a=buy-glass0]')?.classList.contains('located')")
    estimate=run("__shop.shop.bodyJobs()")
    costs={j['id']:j['cost'] for j in estimate}
    print('Estimate',costs,flush=True)
    assert sum(costs.values())==run("__shop.shop.price('body')")
    page.set_viewport_size(dict(width=390,height=844))
    wait("serviceList.scrollWidth<=serviceList.clientWidth+1 && innerWidth===390")
    run('serviceList.scrollTop=0')
    page.screenshot(path=output/'estimate.png')
    for j in estimate:
        assert run('''j=>{
          const button=serviceList.querySelector('[data-a="buy-'+j.id+'"]');
          return button && !button.disabled && button.scrollWidth<=button.clientWidth+1 &&
            button.querySelector('small').textContent.replace(/[^0-9]/g,'')===String(j.cost);
        }''',j)
    tap("buy-glass0")
    assert run("__shop.shop.cash")==wallet
    tap("buy-glass0")
    assert run("!__G.damage.cracked.has('front') && __G.damage.cracked.has('leftGlass') && coating()===finishBefore && signature()===before")
    tap("buy-paint2","buy-paint2")
    assert run("__G.XM.paintDamage.marks.length===1 && __G.XM.paintDamage.marks[0].face===0 && signature()===before")
    tap("buy-panel0","buy-panel0")
    assert run("__G.damage.cracked.has('leftGlass') && __ST.brokenLamps===3 && __ST.jammed===1 && __ST.fluidBrakeA<1")
    tap("buy-lamp0","buy-lamp0")
    assert run("__ST.brokenLamps===2 && !__ST.dark")
    paid=sum(costs[k] for k in ['glass0','paint2','panel0','lamp0'])
    assert run("__shop.shop.cash")==wallet-paid
    assert run("__shop.shop.price('body')")==sum(costs.values())-paid
    page.set_viewport_size(dict(width=940,height=440))
    tap("t5","resume")
    assert run("!__G.damage.cracked.has('front') && __G.damage.cracked.has('leftGlass') && __ST.brokenLamps===2 && __G.XM.paintDamage.marks.length===1 && __ST.jammed===1")
    assert run("__shop.shop.cash")==wallet-paid
    print('Individual repairs, costs and garage reload OK',flush=True)
    tap("t2","buy-body","buy-body")
    assert run("__shop.shop.cash")==wallet-sum(costs.values())
    assert not page.locator('[data-a="buy-body"]').count()
    assert run("!coating() && !__G.damage.cracked.size && !__ST.crushMap && __ST.jammed===1 && __ST.hubs[0].arm>0 && __ST.fluidBrakeA<1")
    tap("t5","load")
    assert run("glazing()===panes && coating()===finishBefore && signature()===before && strikes.length===2 && !__ST.lastHit && __ST.damageMap().fl.level===2")
    tap("close")
    page.locator('#restoreCar').tap()
    wait("!__ST.crushMap && !__ST.jammed && !__ST.hubs[0] && !__ST.lastHit")
    # Refuelling alone is not a tank repair. The fluid tab offers it
    # only after a rear breach. Use a fresh barrier at the rear.
    run("""()=>{
      const s=__ST,w=__COL,k=Math.floor(s.x/w.C)+','+Math.floor(s.z/w.C),prev=w.S[k];
      Object.assign(s,{vx:0,vz:-23,v:-23,vl:0,h:0,r:0});
      w.S[k]=[{a:[s.x-3,s.z-2.44],b:[s.x+3,s.z-2.44],th:0}];
      try{w.resolve(1/60)}finally{w.S[k]=prev}
      s.v=s.vz=s.vx=s.vl=s.r=0;
    }""")
    assert run("__ST.lastHit.leaks.includes('fuel')")
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t3','buy-fuel','buy-fuel')
    assert run("!serviceList.querySelector('[data-a=buy-fuel]') && !__ST.diagnose().some(f=>f.part==='Топливо')")
    run("__ST.modules.generator.wear=.4;__ST.modules.belt.wear=.9")
    tap('t0','t6','zone-front')
    page.locator('#serviceList article').filter(has_text='Генератор').locator('button').tap()
    wait("__bay.active && __bay.selected==='generator'")
    assert run("__ST.modules.generator.wear===.4 && __ST.modules.belt.wear===.9")
    assert not errors, errors[:3]
    print('Two impacts, audio, mobile diagnostics, body repair, save, restore and reset OK')
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    ThreadingHTTPServer.request_queue_size = 128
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
