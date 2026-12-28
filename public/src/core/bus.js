// Tiny event bus. bus.on('name', fn) returns an unsubscribe function.
export class Bus {
  constructor() {
    this.m = new Map();
  }
  on(name, fn) {
    let s = this.m.get(name);
    if (!s) this.m.set(name, (s = new Set()));
    s.add(fn);
    return () => s.delete(fn);
  }
  once(name, fn) {
    const off = this.on(name, e => {
      off();
      fn(e);
    });
    return off;
  }
  emit(name, data) {
    const s = this.m.get(name);
    if (s)
      for (const f of [...s]) {
        try {
          f(data);
        } catch (e) {
          console.error(`[bus:${name}]`, e);
        }
      }
    const all = this.m.get('*');
    if (all) for (const f of [...all]) f(name, data);
  }
  clear() {
    this.m.clear();
  }
  /** Run fn with only these ears (a Map of its own) open: a race can be simulated without the rest of the game hearing it. */
  within(ears, fn) {
    const all = this.m;
    this.m = ears;
    try {
      return fn();
    } finally {
      this.m = all;
    }
  }
}
export const bus = new Bus();
