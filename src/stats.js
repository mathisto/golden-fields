// World stats overlay, toggled with ";" (remembered per browser). A DOM strip, so shots never see it. It reads the
// counts each system already keeps (live records near the camera) and the GPU cull's on-screen canola count.
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compass = (deg) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
const n = (v) => (v ?? 0).toLocaleString('en-US');
const ms = (v) => `${v.toFixed(1)} m/s <i>${Math.round(v * 3.6)} km/h</i>`;
const KEY = 'fields:stats';

export function createStats(app) {
  const el = document.getElementById('stats') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'stats' }));
  let on = false, last = 0, drawnAt = 0, drawn = null;
  try { on = localStorage.getItem(KEY) === '1'; } catch {}
  el.hidden = !on;

  const kd = (e) => {
    if (e.code !== 'Semicolon' || e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    on = !on; el.hidden = !on; last = 0;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
  };
  addEventListener('keydown', kd);

  function section(title, rows) {
    return `<section><h2>${title}</h2><dl>${rows.filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>`;
  }

  function update(now) {
    if (!on || now - last < 250) return;
    last = now;
    const { world: w, state: { params: p }, renderer } = app;
    if (!app.busy && now - drawnAt > 1000) {
      drawnAt = now;
      w.canola.readDrawn(renderer).then((d) => { drawn = d.reduce((a, b) => a + b, 0); }).catch(() => {});
    }
    const s = (sys) => sys?.stats ?? {};
    const cars = s(w.cars), tr = s(w.trains), tb = s(w.turbines), bd = s(w.birds), ins = s(w.insects), cat = s(w.cattle),
      fowl = s(w.fowl), mach = s(w.machines), hay = s(w.hay), yards = s(w.yards), belts = s(w.belts), far = s(w.farTrees),
      side = s(w.roadside), dust = s(w.dust), cn = s(w.canola);
    const wind = w.wind ?? {};
    const pulse = wind.U && p.windSpeed ? Math.round((wind.U / p.windSpeed - 1) * 100) : 0;
    const from = (p.windDir + 180) % 360;
    el.innerHTML = [
      section('Sun and sky', [
        ['sun', `${p.sunElevation.toFixed(1)}° up`],
        ['bearing', `${Math.round(p.sunAzimuth)}° ${compass(p.sunAzimuth)}`],
        ['cloud cover', `${Math.round(p.cloudCover * 100)}%`],
        ['cloud base', `${n(p.cloudBase)} m`],
      ]),
      section('Wind', [
        ['from', `${compass(from)} <i>${Math.round(from)}°</i>`],
        ['at 10 m', ms(wind.U10 ?? 0)],
        ['crop top', `${ms(wind.U ?? 0)}`],
        ['pulse', `${pulse >= 0 ? '+' : '−'}${Math.abs(pulse)}%`],
        ['hub 100 m', ms(tb.hubWind ?? wind.hub ?? 0)],
        ['cloud level', ms(wind.cloud ?? 0)],
      ]),
      section('Air', [
        ['temperature', '<i>not modeled</i>'],
        ['pressure', '<i>not modeled</i>'],
        ['haze', `${p.hazeScale.toFixed(2)}×`],
      ]),
      section('Crops', [
        ['canola on screen', drawn == null ? '…' : n(drawn)],
        ['canola nearby', n((cn.plants ?? []).reduce((a, b) => a + b, 0))],
        ['hay bales', n(hay.bales)],
      ]),
      section('Traffic', [
        ['vehicles', n(cars.vehicles)],
        ['trains', `${n(tr.trains)} <i>${n(tr.vehicles)} cars</i>`],
        ['machinery', n((mach.sprayers ?? 0) + (mach.balers ?? 0) + (mach.cutters ?? 0) + (mach.combines ?? 0))],
        ['crop dusters', n(mach.planes)],
        ['dust plumes', n(dust.plumes)],
      ]),
      section('Life', [
        ['birds', n(bd.birds)],
        ['', `<i>${n(bd.hawks)} hawks · ${n(bd.swallows)} swallows · ${n(bd.gulls)} gulls · ${n(bd.ducks)} ducks</i>`],
        ['insects', n(ins.insects)],
        ['', `<i>${n(ins.bees)} bees · ${n(ins.butterflies)} butterflies · ${n(ins.darners)} darners</i>`],
        ['cattle', `${n(cat.animals)} <i>${n(cat.herds)} herds</i>`],
        ['waterfowl', `${n(fowl.birds)} <i>${n(fowl.broods)} broods</i>`],
      ]),
      section('Built and planted', [
        ['wind turbines', `${n(tb.turbines)} <i>${(tb.rpm ?? 0).toFixed(1)} rpm</i>`],
        ['farmyards', n(yards.yards)],
        ['shelterbelts', n(belts.belts)],
        ['far trees', n(far.trees)],
        ['fence posts', n(side.posts)],
      ]),
    ].join('') + '<p>Counts are what the world is simulating near you. Canola on screen comes from the GPU cull.</p>';
  }

  return {
    update,
    dispose() { removeEventListener('keydown', kd); },
  };
}
