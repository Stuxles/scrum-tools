/**
 * Serves the text files of a folder gzipped. Anything else, and any client
 * that does not take gzip, falls through to express.static.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const TEXT = new Set(['.html', '.css', '.js']);

export function gzipStatic(root) {
  // Only files listed at startup can be asked for, so no URL leaves the folder.
  const files = new Map(readdirSync(root, { recursive: true })
    .filter(name => TEXT.has(path.extname(name)))
    .map(name => [`/${name.replaceAll('\\', '/')}`, { file: path.join(root, name) }]));

  return (req, res, next) => {
    const entry = files.get(req.path === '/' ? '/index.html' : req.path);
    if (!entry || !['GET', 'HEAD'].includes(req.method)) return next();

    res.vary('Accept-Encoding');
    if (!req.acceptsEncodings('gzip')) return next();

    const mtime = statSync(entry.file, { throwIfNoEntry: false })?.mtimeMs;
    if (!mtime) return next();
    if (entry.mtime !== mtime) {
      entry.body  = gzipSync(readFileSync(entry.file), { level: 9 });
      entry.mtime = mtime;
    }

    res.type(path.extname(entry.file));
    res.set({ 'Content-Encoding': 'gzip', 'Cache-Control': 'public, max-age=0' });
    res.send(entry.body); // adds the ETag and answers 304 when it still matches
  };
}
