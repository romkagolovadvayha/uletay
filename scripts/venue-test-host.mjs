import assert from 'node:assert/strict';
import vm from 'node:vm';

// Real venue script, no graphics adapter. Keep window and document events
// distinct because react-native-webview uses different targets on iOS and Android.
export function createVenueTestHost(html, { width = 390, height = 686, platform = 'android', webgl = true, onMessage, clock = Date } = {}) {
  let script = html.split('<script>')[1].split('</script>')[0];
  // Leave Three's meshes, cameras, transforms and visibility logic intact.
  // Only the last step, drawing to a GPU context, is simulated.
  let scene, camera, frames=0;
  const buffers = [];
  class TestRenderer {
    setDrawingBufferSize(width, height, ratio) { buffers.push({ width, height, ratio }); }
    dispose() {}
    render(nextScene, nextCamera) {
      frames++;
      scene = nextScene;
      camera = nextCamera;
      scene.updateMatrixWorld();
    }
  }
  if (webgl) {
    assert.ok(script.includes('new T.WebGLRenderer('), 'Missing venue WebGL constructor');
    script = script.replace('new T.WebGLRenderer(', 'new window.TestRenderer(');
  }
  const noop = () => {};
  const badges = [];
  const ctx = new Proxy({
    measureText(text) { return { width: text.length * 6 }; },
    createLinearGradient() { return { addColorStop: noop }; },
  }, { get: (obj, key) => obj[key] ?? noop });
  const overlay = Object.assign(Object.create(ctx), {
    clearRect() { badges.length = 0; },
    fillText(text,x,y) { badges.push({text,x,y}); },
  });
  const contents = new Set(), events = [], commands = {}, windowEvents = {}, documentEvents = {};
  const element = () => ({
    style: {}, dataset: {}, handlers: {}, contains: () => false, closest: () => null, firstElementChild: { style: {} }, hidden: false,
    getContext(type) { return type === '2d' ? (this === nodes.paths ? overlay : ctx) : null; },
    hasPointerCapture: () => false, setPointerCapture: noop,
    append(el) { if (this === nodes.labels) contents.add(el); },
    remove() { contents.delete(this); },
    addEventListener(name, fn) { this.handlers[name] = fn; }, removeEventListener: noop,
    setAttribute(key, value) { this[key] = value; },
  });
  const nodes = Object.fromEntries(['field', 'paths', 'labels', 'north'].map(id => [id, element()]));
  let tick;
  const reducedMotion = { matches: true };
  const host = {
    TestRenderer, Date: clock, atob, performance, innerWidth: width, innerHeight: height, devicePixelRatio: 2, matchMedia: () => reducedMotion,
    Image: class { async decode() { assert.ok(this.src.startsWith('data:image/webp;base64,')); } },
    document: {
      getElementById: id => nodes[id], createElement: element, createElementNS: element,
      fonts: { ready: Promise.resolve() }, addEventListener: (name, fn) => { documentEvents[name] = fn; },
    },
    console: { warn: noop, error: noop, log: noop }, setInterval: noop, clearInterval: noop, clearTimeout, setTimeout,
    addEventListener: (name, fn) => { windowEvents[name] = fn; },
    ReactNativeWebView: {
      postMessage(data) {
        events.push(JSON.parse(data));
        onMessage?.({ nativeEvent: { data } });
      },
    },
    requestAnimationFrame: fn => { tick = fn; return 1; }, cancelAnimationFrame: () => { tick = null; },
  };
  host.window = host;
  host.self = host;
  vm.runInNewContext(script, host, { filename: 'venue-scene.js' });
  const target = platform === 'ios' ? windowEvents : documentEvents;
  Object.assign(commands, windowEvents, documentEvents, { message: target.message });
  assert.equal(typeof commands.message, 'function', 'Missing ' + platform + ' message listener');
  return {
    nodes, commands, events, badges, buffers, reducedMotion, THREE:host.THREE,
    get scene() { return scene; },
    get frames() { return frames; },
    get camera() { return camera; },
    get model() { return scene?.children.find(child => child.isGroup); },
    ready: new Promise(resolve => setImmediate(resolve)),
    visible: () => [...contents].filter(node => !node.hidden),
    cmd: packet => commands.message({ data: JSON.stringify(packet) }),
    draw(time=1000) { if (tick) { const fn = tick; tick = null; fn(time); } },
    resize(w, h) { host.innerWidth = w; host.innerHeight = h; windowEvents.resize(); },
  };
}
