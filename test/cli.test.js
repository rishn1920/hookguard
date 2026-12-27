const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const CLI = process.env.HOOKGUARD_CLI || path.join(__dirname, '..', 'bin', 'hookguard-dlq');

function startServer(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function stopServer(server) {
  return new Promise((resolve, reject) => {
    if (server.closeAllConnections) server.closeAllConnections();
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

function runCli(args, env = {}, timeoutMs = 10000) {
  const childEnv = { ...process.env };
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete childEnv[key];
    else childEnv[key] = value;
  }
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args], { env: childEnv });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, status });
    });
  });
}

function jsonResponse(req, res, status, payload) {
  req.on('data', () => {});
  req.on('end', () => {
    const body = JSON.stringify(payload);
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(body);
  });
}

test('version prints the package version', async () => {
  const result = await runCli(['--version']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), '1.0.1');
});

test('help lists the available commands', async () => {
  const result = await runCli(['--help']);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage:/);
  assert.match(result.stdout, /send/);
  assert.match(result.stdout, /replay/);
});

test('send reports a successful response and exits 0', async () => {
  const { server, baseUrl } = await startServer((req, res) => jsonResponse(req, res, 200, { ok: true }));
  try {
    const result = await runCli(['send', `${baseUrl}/webhook`]);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Status: 200/);
    assert.match(result.stdout, /"ok":true/);
  } finally {
    await stopServer(server);
  }
});

test('send exits 1 when the endpoint returns an HTTP error', async () => {
  const { server, baseUrl } = await startServer((req, res) => jsonResponse(req, res, 500, { error: 'boom' }));
  try {
    const result = await runCli(['send', `${baseUrl}/webhook`]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /HTTP 500/);
  } finally {
    await stopServer(server);
  }
});

test('send rejects a malformed JSON body without contacting the endpoint', async () => {
  const result = await runCli(['send', 'http://127.0.0.1:1/webhook', '--body', 'not-json']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Failed/);
});

test('test reports all passes and exits 0', async () => {
  const { server, baseUrl } = await startServer((req, res) => jsonResponse(req, res, 200, { ok: true }));
  try {
    const result = await runCli(['test', `${baseUrl}/hook`, '--fail-rate', '0', '--count', '3']);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /3 passed, 0 failed/);
  } finally {
    await stopServer(server);
  }
});

test('test reports failures and exits 1 when every request fails', async () => {
  const { server, baseUrl } = await startServer((req, res) => jsonResponse(req, res, 500, { error: 'boom' }));
  try {
    const result = await runCli(['test', `${baseUrl}/hook`, '--fail-rate', '1', '--count', '3']);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /0 passed, 3 failed/);
  } finally {
    await stopServer(server);
  }
});

test('list requires HOOKGUARD_API_KEY', async () => {
  const result = await runCli(['list'], { HOOKGUARD_API_KEY: undefined });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /HOOKGUARD_API_KEY/);
});

test('list prints webhooks returned by the API', async () => {
  const { server, baseUrl } = await startServer((req, res) => {
    assert.equal(req.method, 'GET');
    assert.match(req.url, /^\/webhooks\?status=failed/);
    jsonResponse(req, res, 200, {
      webhooks: [{ id: 'wh_123', url: 'https://example.com/hook', http_status: 500, attempts: 2 }],
    });
  });
  try {
    const result = await runCli(['list', '--status', 'failed'], {
      HOOKGUARD_API_KEY: 'test_key',
      HOOKGUARD_API_URL: baseUrl,
    });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /wh_123/);
    assert.match(result.stdout, /500/);
  } finally {
    await stopServer(server);
  }
});

test('replay reports success when the API accepts the replay', async () => {
  const { server, baseUrl } = await startServer((req, res) => {
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/webhooks/wh_123/replay');
    jsonResponse(req, res, 200, { ok: true });
  });
  try {
    const result = await runCli(['replay', 'wh_123'], {
      HOOKGUARD_API_KEY: 'test_key',
      HOOKGUARD_API_URL: baseUrl,
    });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /replayed successfully/);
  } finally {
    await stopServer(server);
  }
});

test('replay exits 1 when the API returns an error', async () => {
  const { server, baseUrl } = await startServer((req, res) => jsonResponse(req, res, 500, { error: 'boom' }));
  try {
    const result = await runCli(['replay', 'wh_123'], {
      HOOKGUARD_API_KEY: 'test_key',
      HOOKGUARD_API_URL: baseUrl,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Replay failed: HTTP 500/);
  } finally {
    await stopServer(server);
  }
});