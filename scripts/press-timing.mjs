/**
 * Times what the viewer sees after each remote key, on the set, through the
 * inspector ("The inspector on the set" in TODO/ACTIVE.md gives the port).
 *
 *   node scripts/press-timing.mjs PORT "up right enter down*20 back" [quietMs]
 *
 * A step ends once the page has not changed for `quietMs` (1000), or at 60 s.
 * `a*20` presses every 200 ms and is timed as one step. Each line gives:
 *   settled  from the first press to the page's last change
 *   worst    the longest gap between frames, which is what a freeze is
 *   slow     frames over 50 ms, of all frames
 *   parse    time inside JSON.parse and Response.json, reading the body included
 *   fetches  requests finished in the step, and the longest of them
 */
const KEYS = { left: 37, up: 38, right: 39, down: 40, enter: 13, back: 10009 };
const REPEAT_MS = 200;
const LIMIT_MS = 60_000;

const [port, sequence, quiet = '1000'] = process.argv.slice(2);
const quietMs = Number(quiet);
const steps = (sequence ?? '').split(/\s+/).filter(Boolean).map((name) => {
  const [key, times = '1'] = name.split('*');
  return { name, code: KEYS[key], times: Number(times) };
});
if (!port || steps.length === 0 || !(quietMs > 0) || steps.some((step) => !step.code || !(step.times >= 1))) {
  console.error(`usage: press-timing.mjs PORT "KEY[*TIMES] ..." [quietMs], keys: ${Object.keys(KEYS).join(' ')}`);
  process.exit(2);
}

/** Runs in the page: Chromium 47, so ES5 and no PerformanceObserver. */
function install() {
  if (window.__pressTiming) return;
  var m = (window.__pressTiming = {});
  m.reset = function () {
    m.start = m.changed = m.frame = performance.now();
    m.worst = m.slow = m.frames = m.parse = 0;
  };
  m.reset();
  (function tick() {
    requestAnimationFrame(function () {
      var now = performance.now();
      var gap = now - m.frame;
      m.frame = now;
      m.frames++;
      if (gap > 50) m.slow++;
      if (gap > m.worst) m.worst = gap;
      tick();
    });
  })();
  new MutationObserver(function () { m.changed = performance.now(); })
    .observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  var parse = JSON.parse;
  JSON.parse = function () {
    var from = performance.now();
    try { return parse.apply(this, arguments); } finally { m.parse += performance.now() - from; }
  };
  var json = Response.prototype.json;
  Response.prototype.json = function () {
    var from = performance.now();
    return json.apply(this, arguments).then(function (value) { m.parse += performance.now() - from; return value; });
  };
  m.read = function () {
    var fetches = performance.getEntriesByType('resource').filter(function (e) {
      return e.responseEnd >= m.start && e.initiatorType !== 'img';
    });
    return {
      now: performance.now(), start: m.start, changed: m.changed, worst: m.worst,
      slow: m.slow, frames: m.frames, parse: m.parse, fetches: fetches.length,
      longest: Math.max.apply(null, [0].concat(fetches.map(function (e) { return e.duration; }))),
    };
  };
}

const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = pages.find((entry) => entry.type === 'page') ?? pages[0];
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });

let lastId = 0;
const waiting = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  waiting.get(message.id)?.(message);
  waiting.delete(message.id);
};
const send = (method, params) => new Promise((resolve) => {
  waiting.set(++lastId, resolve);
  socket.send(JSON.stringify({ id: lastId, method, params }));
});
const evaluate = async (expression) => {
  const { result, error } = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (error || result.wasThrown || result.exceptionDetails) throw new Error(JSON.stringify(error ?? result));
  return result.result.value;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ms = (value) => `${Math.round(value)} ms`;

await evaluate(`(${install})()`);
for (const { name, code, times } of steps) {
  await evaluate('performance.clearResourceTimings(); window.__pressTiming.reset()');
  for (let press = 0; press < times; press++) {
    if (press > 0) await sleep(REPEAT_MS);
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code });
    }
  }
  let r;
  do {
    await sleep(100);
    r = await evaluate('window.__pressTiming.read()');
  } while (r.now - r.changed < quietMs && r.now - r.start < LIMIT_MS);
  const settled = r.now - r.changed < quietMs ? 'never' : ms(r.changed - r.start);
  console.log(`${name}: settled ${settled}, worst ${ms(r.worst)}, slow ${r.slow}/${r.frames}, `
    + `parse ${ms(r.parse)}, fetches ${r.fetches} (longest ${ms(r.longest)})`);
}
socket.close();
