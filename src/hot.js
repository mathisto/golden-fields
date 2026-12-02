// Hot-reload cache (loop speed, docs/HARNESS.md). Vite re-executes only the modules an edit touches and their
// importers; every other module keeps its function objects. So a system's factory function is a perfect version
// key: when its module (or anything it imports) changes, the factory is a new function and the system rebuilds;
// otherwise the new world reuses the old system with its built and compiled materials. Shared objects a system
// reads through `u` (the atmosphere, the clouds) are passed as deps, so a rebuilt atmosphere rebuilds its users.
// Ownership is counted: a world releases its systems on dispose, and a system is disposed when no world holds it.
const CACHE = (window.__fieldsHot ??= new WeakMap());

export function hot(factory, deps, build) {
  const e = CACHE.get(factory);
  if (e && e.deps.length === deps.length && e.deps.every((d, i) => d === deps[i]) && e.obj.__refs > 0) {
    e.obj.__refs++;
    hotStats.reused++;
    return e.obj;
  }
  const t0 = performance.now();
  const obj = build();
  hotStats.ms[factory.name] = +(performance.now() - t0).toFixed(1); // constructor time, for slow reloads
  obj.__refs = 1;
  CACHE.set(factory, { deps, obj });
  hotStats.built++;
  return obj;
}

export function release(obj) {
  if (!obj) return;
  obj.__refs = (obj.__refs ?? 1) - 1;
  if (obj.__refs <= 0) obj.dispose();
}

export const hotStats = (window.__fieldsHotStats ??= { built: 0, reused: 0 });
hotStats.ms ??= {};
