import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

// Newly uploaded files must be readable before Vite's public-directory watcher catches up.
// Restrict this dev-only handler to the editor's content-hash filenames; support media seeking.
function uploadedMedia(): Plugin {
  const mime: Record<string, string> = {
    jpg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    mp4: 'video/mp4',
    webm: 'video/webm',
    ogg: 'audio/ogg',
  };
  return {
    name: 'mujica-uploaded-media',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0] || '';
        if (!path.startsWith('/assets/uploads/')) return next();
        const match =
          /^\/assets\/uploads\/([a-f0-9]{24})\.(jpg|png|gif|webp|wav|mp3|mp4|webm|ogg)$/.exec(path);
        if (!match || !['GET', 'HEAD'].includes(req.method || '')) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const file = resolve(server.config.publicDir, 'assets/uploads', `${match[1]}.${match[2]}`);
        try {
          const info = await stat(file);
          if (!info.isFile()) throw new Error('not a file');
          let start = 0,
            end = info.size - 1;
          const range = req.headers.range;
          if (range) {
            const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
            if (!parts || (!parts[1] && !parts[2])) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${info.size}`);
              res.end();
              return;
            }
            if (parts[1]) {
              start = Number(parts[1]);
              if (parts[2]) end = Math.min(end, Number(parts[2]));
            } else start = Math.max(0, info.size - Number(parts[2]));
            if (start > end || start < 0 || start >= info.size) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${info.size}`);
              res.end();
              return;
            }
            res.statusCode = 206;
            res.setHeader('Content-Range', `bytes ${start}-${end}/${info.size}`);
          }
          res.setHeader('Content-Type', mime[match[2]]);
          res.setHeader('Content-Length', end - start + 1);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          const stream = createReadStream(file, { start, end });
          stream.on('error', () => res.destroy());
          res.on('close', () => stream.destroy());
          stream.pipe(res);
        } catch {
          res.statusCode = 404;
          res.end();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [uploadedMedia(), react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': { target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:8180' },
      '/media': { target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:8180' },
    },
  },
});
