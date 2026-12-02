import { describe, expect, it } from 'vitest';
import { parseAst } from 'vite';
import { eagerCompile } from './eagerCompile';

/** The legacy chunk's shape, as `@vitejs/plugin-legacy` 7 and terser emit it. */
const LEGACY =
  '!function(){var e=["a"];function o(e){return e}System.register([],function(s,l){"use strict";' +
  'return{execute:function(){var s=o(e);globalThis.ran=s}}})}();';

describe('eagerCompile', () => {
  it('parenthesises the outer, declare and execute functions and nothing else', () => {
    expect(eagerCompile(LEGACY, parseAst)).toBe(
      '(function(){var e=["a"];function o(e){return e}System.register([],(function(s,l){"use strict";' +
        'return{execute:(function(){var s=o(e);globalThis.ran=s})}}))})();',
    );
  });

  it('leaves code that runs as before', () => {
    let execute: (() => void) | undefined;
    const scope = { ran: undefined as unknown };
    const System = {
      register: (_dependencies: string[], declare: () => { execute: () => void }) => {
        execute = declare().execute;
      },
    };
    new Function('System', 'globalThis', eagerCompile(LEGACY, parseAst))(System, scope);
    execute?.();
    expect(scope.ran).toEqual(['a']);
  });

  it('refuses a bundle of another shape rather than passing it through', () => {
    expect(() => eagerCompile('(function(){System.register([],function(){return{execute:function(){}}})})();', parseAst)).toThrow(
      /no outer function/,
    );
    expect(() => eagerCompile('!function(){}();', parseAst)).toThrow(/0 System.register calls/);
    expect(() =>
      eagerCompile('!function(){System.register([],function(){return{execute:function(){}}});System.register([],function(){})}();', parseAst),
    ).toThrow(/2 System.register calls/);
    expect(() => eagerCompile('!function(){System.register([],function(){return{}})}();', parseAst)).toThrow(/0 execute functions/);
    expect(() => eagerCompile('var a=1;!function(){}();', parseAst)).toThrow(/not one statement/);
  });
});
