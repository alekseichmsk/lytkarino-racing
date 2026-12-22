"""Launch the shortcut and test the renderer paths in a local mobile browser."""
import argparse
import json
import tempfile
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles

ROOT = Path(__file__).resolve().parents[1]
HOME = json.loads((ROOT / 'manifest.json').read_text())['start_url'].removeprefix('./')
UA = ('Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')


def run(browser, origin, mode, output):
    page = browser.new_page(viewport={'width': 860, 'height': 390}, device_scale_factor=2.8,
                            is_mobile=True, has_touch=True, user_agent=UA)
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:480])
            if m.type == 'error' or 'INVALID_OPERATION' in m.text else None)
    page.add_init_script("""(mode=>{
      if(mode==='webgl1')Object.defineProperty(window,'localStorage',{
        get(){throw new DOMException('Storage unavailable','SecurityError')}
      });
      if(mode==='home')localStorage.setItem('x5gfxset',JSON.stringify({preset:'ultra',gv:5,shadow:3,scale:1.25}));
      if(mode==='interrupted')localStorage.setItem('x5.start./',String(Date.now()));
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(mode==='webgl1'&&type==='webgl2')return null;
        const gl=get.call(this,type,...args);
        if(type.includes('webgl')&&gl&&mode==='xclipse'){
          const read=gl.getParameter.bind(gl);
          gl.getParameter=id=>id===37446?'ANGLE (Samsung Xclipse) on Vulkan':read(id);
        }
        if(type.includes('webgl')&&gl&&mode==='black'){
          const read=gl.readPixels.bind(gl);
          gl.readPixels=(...args)=>{
            if(gl.canvas.width>320)args[6].fill(0);
            else read(...args);
          };
        }
        if(type==='webgl2'&&gl&&mode==='missing-instance'){
          const draw=gl.drawArraysInstanced.bind(gl);
          gl.drawArraysInstanced=(a,b,c,d)=>draw(a,b,c,Math.max(0,d-1));
        }
        return gl;
      };
    })(""" + json.dumps(mode) + ")")
    path = 'index.html?on&snow&plow&chase&wip=4' if mode == 'xclipse' else HOME
    if mode in ('canvas', 'webgl1', 'missing-instance'):
        path += '&on&snow&plow&chase&wip=4'
    page.goto(origin + path, wait_until='domcontentloaded')
    if mode == 'black':
        page.wait_for_url('**/*render=canvas*', wait_until='domcontentloaded')
    page.wait_for_function("window.__boot?.ready && !document.getElementById('ldr') && __ST.brakes")
    state = page.evaluate("""()=>({
       home:__boot.home, mode:__boot.label, safe:__boot.safe, version:__boot.version,
       area:__R.domElement.width*__R.domElement.height, loaded:!!__XM.cabOk,
       glError:__boot.version?__R.getContext().getError():0, traffic:__traffic.cars.length,
       shadow:__R.shadowMap.enabled, frames:__WX.t
    })""")
    print(mode, json.dumps(state, ensure_ascii=False), flush=True)
    assert state['home'] == (mode != 'xclipse') and state['safe'], state
    assert state['glError'] == 0 and not state['shadow'] and 0 < state['area'] <= 540000, state
    expected = {'home': 2, 'xclipse': 2, 'webgl1': 1, 'missing-instance': 1, 'canvas': 0, 'interrupted': 0, 'black': 0}
    assert state['version'] == expected[mode] and state['loaded'] == bool(expected[mode]), state
    page.screenshot(path=str(output / (mode+'.png')), scale='css')
    if mode == 'home':
        assert page.evaluate("JSON.parse(localStorage.x5gfxset).preset==='ultra' && !localStorage.getItem('x5.start./')")
        # Lose and restore the actual WebGL context after the first visible frame.
        page.evaluate("()=>{window.extLoss=__R.getContext().getExtension('WEBGL_lose_context');extLoss.loseContext()}")
        page.wait_for_function("__boot.blocked && !!document.getElementById('ldr')")
        page.evaluate("()=>extLoss.restoreContext()")
        page.wait_for_function("!__boot.blocked && !document.getElementById('ldr') && !__R.getContext().isContextLost()")
        assert page.evaluate("__R.getContext().getError()===0")
        print('context restored', flush=True)
    if not expected[mode]:
        assert page.locator('link[rel=manifest]').get_attribute('href') == 'manifest-canvas.json'
    if mode == 'canvas':
        session = page.context.new_cdp_session(page)
        def pedal(selector):
            box = page.locator(selector).bounding_box()
            point = {'x': box['x'] + box['width']*.5, 'y': box['y'] + box['height']*.15}
            session.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [point]})
        def release():
            session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        start = page.evaluate('__ST.z')
        pedal('#gasP')
        page.wait_for_function('__ST.v>3', timeout=20000)
        release()
        speed = page.evaluate('__ST.v')
        pedal('#brkP')
        page.wait_for_function('Math.abs(__ST.v)<.1', timeout=20000)
        release()
        assert abs(page.evaluate('__ST.z') - start) > .5, start
        print('touch start, brake to stop', speed, 'm/s', flush=True)
        page.locator('#bCam').tap()
        page.wait_for_function('!__G.chase')
        page.locator('#telemetry').tap()
        page.locator('#gaugePanel').wait_for(state='visible')
        assert 'снег на кузове' in page.locator('#gaugePanel').inner_text().lower()
        page.locator('#telemetry').tap()
        page.keyboard.press('y')
        page.wait_for_function('__WX.w===4')
        page.screenshot(path=str(output / 'cabin.png'), scale='css')
        page.set_viewport_size({'width':390,'height':860})
        page.wait_for_function('__R.domElement.height>__R.domElement.width')
        page.evaluate('()=>__gfxPanel(true)')
        page.screenshot(path=str(output / 'portrait.png'), scale='css')
        assert page.locator('.gfxModes').is_visible()
        assert page.locator('#gc_fps').is_visible() and not page.locator('#gc_ssao').is_visible()
    assert not errors, errors[:3]
    page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--chromium')
    parser.add_argument('--cases', nargs='+', default=['canvas','interrupted','webgl1','home','xclipse','missing-instance','black'])
    parser.add_argument('--output', type=Path, default=Path(tempfile.mkdtemp(prefix='boot-')))
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    print(args.output, flush=True)
    with ThreadingHTTPServer(('127.0.0.1',0), partial(LocalFiles, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                for mode in args.cases:
                    flags = ['--disable-dev-shm-usage']
                    if mode == 'canvas':
                        flags.append('--disable-webgl')
                    else:
                        flags.extend(['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
                    with playwright.chromium.launch(executable_path=args.chromium, args=flags) as browser:
                        run(browser, f'http://127.0.0.1:{server.server_port}/', mode, args.output)
        finally:
            server.shutdown()
