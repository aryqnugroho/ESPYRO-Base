import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { resolve } from 'node:path';

// PGlite takes no lock of its own, and two processes on one folder corrupt it.
// The lock is a localhost port: the OS frees it when its owner dies, so it never goes stale.
export function lockDataDir(dir: string): Promise<Server> {
  const hash = createHash('sha1').update(resolve(dir).toLowerCase()).digest();
  const port = 40000 + (hash.readUInt16BE(0) % 5000);
  return new Promise((done, fail) => {
    const server = createServer()
      .once('error', (err) =>
        fail(
          new Error(
            `Another local API is already using ${dir} (lock port ${port}). Stop it with Ctrl+C in its terminal, then run this again.`,
            { cause: err },
          ),
        ),
      )
      .listen(port, '127.0.0.1', () => done(server));
  });
}
