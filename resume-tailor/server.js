const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { analyzeDemo, refineDemoSuggestion } = require('./lib/demoAnalyzer');
const { analyzeWithLLM, refineWithLLM, testConnection } = require('./lib/llmClient');

const PORT = process.env.PORT || 3890;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const MASTER_FILE = path.join(DATA_DIR, 'master-resume.json');
const VERSIONS_FILE = path.join(DATA_DIR, 'versions.json');
const DOCX_SCRIPT = path.join(ROOT_DIR, 'scripts', 'extract_docx.py');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('请求体过大（限制 10MB）'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('无效的 JSON 请求体'));
      }
    });
    req.on('error', reject);
  });
}

function readStore(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

function writeStore(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function extractDocxBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const tmpPath = path.join(os.tmpdir(), `resume-${Date.now()}-${Math.random().toString(36).slice(2)}.docx`);
    fs.writeFileSync(tmpPath, buffer);
    execFile('python', [DOCX_SCRIPT, tmpPath], { encoding: 'utf8', maxBuffer: 5 * 1024 * 1024 }, (err, stdout, stderr) => {
      try { fs.unlinkSync(tmpPath); } catch (_) {}
      if (err) {
        reject(new Error(stderr || err.message || 'DOCX 解析失败'));
        return;
      }
      resolve(stdout.trim());
    });
  });
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = parsedUrl.pathname;

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, version: '1.0.0' });
    }

    if (pathname === '/api/master' && req.method === 'GET') {
      return sendJson(res, 200, readStore(MASTER_FILE, { rawText: '' }));
    }

    if (pathname === '/api/master' && req.method === 'POST') {
      const body = await readJsonBody(req);
      writeStore(MASTER_FILE, { rawText: body.rawText || '', updatedAt: new Date().toISOString() });
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/versions' && req.method === 'GET') {
      return sendJson(res, 200, { versions: readStore(VERSIONS_FILE, []) });
    }

    if (pathname === '/api/versions' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const versions = readStore(VERSIONS_FILE, []);
      const entry = {
        id: `ver-${Date.now()}`,
        createdAt: new Date().toISOString(),
        company: body.company || '未命名公司',
        role: body.role || '目标岗位',
        matchScore: body.matchScore || 0,
        jdText: body.jdText || '',
        resumeStruct: body.resumeStruct || null,
        markdown: body.markdown || ''
      };
      versions.unshift(entry);
      writeStore(VERSIONS_FILE, versions.slice(0, 100));
      return sendJson(res, 200, { ok: true, entry });
    }

    if (pathname.startsWith('/api/versions/') && req.method === 'DELETE') {
      const id = decodeURIComponent(pathname.replace('/api/versions/', ''));
      const versions = readStore(VERSIONS_FILE, []);
      const next = versions.filter(v => v.id !== id);
      writeStore(VERSIONS_FILE, next);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/parse-file' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const filename = (body.filename || '').toLowerCase();
      const buffer = Buffer.from(body.contentBase64 || '', 'base64');

      if (filename.endsWith('.txt') || filename.endsWith('.md')) {
        return sendJson(res, 200, { ok: true, text: buffer.toString('utf8') });
      }
      if (filename.endsWith('.docx')) {
        const text = await extractDocxBuffer(buffer);
        return sendJson(res, 200, { ok: true, text });
      }
      if (filename.endsWith('.pdf')) {
        return sendJson(res, 400, {
          ok: false,
          error: '本地轻量版暂不直接解析 PDF 排版文件，建议在 PDF 中全选复制文字粘贴到输入框，或另存为 .docx / .txt 上传。'
        });
      }
      return sendJson(res, 400, { ok: false, error: '仅支持 .docx、.md、.txt 格式文件。' });
    }

    if (pathname === '/api/test-llm' && req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body.apiKey) {
        return sendJson(res, 400, { ok: false, error: '请先填写 API Key' });
      }
      const result = await testConnection(body);
      return sendJson(res, 200, result);
    }

    if (pathname === '/api/analyze' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const { masterResumeText, jdText, targetFocus, apiConfig } = body;
      if (!masterResumeText || !masterResumeText.trim()) {
        return sendJson(res, 400, { ok: false, error: '请先输入或上传你的母版简历内容' });
      }
      if (!jdText || !jdText.trim()) {
        return sendJson(res, 400, { ok: false, error: '请先粘贴目标岗位的 JD 描述' });
      }

      const useLive = apiConfig && apiConfig.mode === 'live' && apiConfig.apiKey && apiConfig.apiKey.trim();
      const result = useLive
        ? await analyzeWithLLM({ masterResumeText, jdText, targetFocus, apiConfig })
        : analyzeDemo({ masterResumeText, jdText, targetFocus });

      return sendJson(res, 200, { ok: true, result });
    }

    if (pathname === '/api/refine' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const { suggestion, userAnswer, instruction, jdText, apiConfig } = body;
      const useLive = apiConfig && apiConfig.mode === 'live' && apiConfig.apiKey && apiConfig.apiKey.trim();
      const refinedText = useLive
        ? await refineWithLLM({ suggestion, userAnswer, instruction, jdText, apiConfig })
        : refineDemoSuggestion({ suggestion, userAnswer, instruction });

      return sendJson(res, 200, { ok: true, suggestedText: refinedText });
    }

    if (req.method === 'GET') {
      return serveStatic(pathname, res);
    }

    sendJson(res, 404, { ok: false, error: 'Not Found' });
  } catch (err) {
    console.error('[Server Error]', err);
    sendJson(res, 500, { ok: false, error: err.message || '服务器内部错误' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ResuCraft local server running at http://127.0.0.1:${PORT}`);
});
