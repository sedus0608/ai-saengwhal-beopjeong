'use strict';

// 내 컴퓨터에서 실행하는 서버 (npm start)
// 화면 파일(public/)을 보여 주고, /api/ 요청은 lib/api.js 로 넘긴다.
// Vercel 에 배포하면 이 파일 대신 api/index.js 가 쓰인다.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// ---------- .env 로드 (API 키 등) ----------
// 이미 설정된 환경변수는 덮어쓰지 않는다
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile(path.join(__dirname, '.env'));

// .env 를 읽은 뒤에 불러와야 키 설정이 반영된다
const ai = require('./lib/ai');
const { handleApi } = require('./lib/api');
const limiter = require('./lib/ratelimit');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/')) return handleApi(req, res);
  return serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  const max = limiter.limit();
  console.log(`AI 생활법정 실행 중: http://localhost:${PORT}  [AI 모드: ${ai.providerLabel()}]${max ? `  [하루 AI 재판 ${max}번 제한]` : ''}`);
});
