import test from 'node:test';
import assert from 'node:assert/strict';
import { probeWebGL2 } from './webgl-support.js';

test('WebGL2 capability probe releases its temporary context', () => {
  let released = 0;
  const result = probeWebGL2(() => ({
    getContext: (name) => {
      assert.equal(name, 'webgl2');
      return {
        getExtension: (extension) => {
          assert.equal(extension, 'WEBGL_lose_context');
          return {
            loseContext: () => {
              released += 1;
            },
          };
        },
      };
    },
  }));
  assert.equal(result, true);
  assert.equal(released, 1);
});

test('WebGL2 capability probe treats missing context and browser errors as unavailable', () => {
  assert.equal(
    probeWebGL2(() => ({ getContext: () => null })),
    false,
  );
  assert.equal(
    probeWebGL2(() => {
      throw new Error('canvas unavailable');
    }),
    false,
  );
});
