import { expect, it } from 'vitest';
import { lockDataDir } from './lockDataDir.js';

it('refuses a second owner of one data folder until the first lets go', async () => {
  const first = await lockDataDir('./tmp/lock-test');
  await expect(lockDataDir('./tmp/lock-test')).rejects.toThrow('already using');
  await new Promise((done) => first.close(done));
  const next = await lockDataDir('./tmp/lock-test');
  await new Promise((done) => next.close(done));
});
