// The game is plain browser modules. In the page, index.html's import map says where 'three' lives; Node has no import map,
// so this tells it the same thing. Loaded before the tests with: node --import ./tests/support/three.mjs --test tests/
import { registerHooks } from 'node:module';

const three = new URL('../../public/vendor/three.min.js', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return { url: three, format: 'module', shortCircuit: true };
    const found = next(specifier, context);
    return found.url.includes('/public/') ? { ...found, format: 'module' } : found;
  },
});
