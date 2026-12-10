import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { closeSync, existsSync, mkdirSync, openSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createOrderMailer } from './order-mail.js';

const root = dirname(fileURLToPath(import.meta.url));
const logDirectory = join(root, 'data');
const logPath = join(logDirectory, 'local-server.log');
const port = '4173';
const host = '127.0.0.1';
const healthUrl = `http://${host}:${port}/api/health`;
const instance = createHash('sha256').update(realpathSync(root)).digest('hex');

async function serverStatus() {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(1200), redirect: 'manual' });
    const health = response.ok ? await response.json().catch(() => null) : null;
    if (health?.service !== 'kongne-shop' || health.instance !== instance) return { status: 'occupied' };
    return { status: 'ready', runId: health.runId, stopping: health.stopping, mailEnabled: health.orderEmailEnabled };
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return { status: 'stopped' };
    throw new Error(`${host}:${port}에서 서버 응답을 확인할 수 없습니다.`, { cause: error });
  }
}

function startServer() {
  mkdirSync(logDirectory, { recursive: true });
  const log = openSync(logPath, 'a', 0o600);
  try {
    return spawn(process.execPath, ['server.js'], {
      cwd: root,
      env: { ...process.env, HOST: host, PORT: port },
      stdio: ['ignore', log, log],
      detached: true,
      windowsHide: true,
    });
  } finally {
    closeSync(log);
  }
}

function occupiedPort() {
  return new Error('4173 포트를 다른 프로그램이나 다른 폴더의 콩네상점이 사용 중입니다. 기존 서버를 종료한 뒤 다시 실행해 주세요.');
}

function checkProject() {
  if (Number(process.versions.node.split('.')[0]) < 20) {
    throw new Error('Node.js 20 이상을 설치한 뒤 다시 실행해 주세요.');
  }
  const projectFiles = [
    'index.html', 'server.js', 'catalog.js', 'accounting.js', 'accounting-demo.js', 'order-mail.js', 'package.json',
    'images/cookies.jpg', 'images/produce.jpg', 'images/silso.jpg',
  ];
  if (!projectFiles.every((file) => existsSync(join(root, file)))) {
    throw new Error('ZIP 파일을 모두 풀고 실행 파일을 다시 눌러 주세요.');
  }
}

async function stopServer(current) {
  if (current.status === 'stopped') {
    console.log('이 폴더의 콩네상점 서버는 이미 꺼져 있습니다.');
    return;
  }
  if (current.status === 'occupied') throw occupiedPort();
  if (typeof current.runId !== 'string' || !/^[0-9a-f]{32}$/.test(current.runId)) {
    throw new Error('실행 중인 서버가 종료 파일을 지원하지 않습니다. 서버를 켠 터미널에서 Control + C를 누른 뒤 새 실행 파일로 시작해 주세요.');
  }

  const request = join(logDirectory, `local-stop-${current.runId}`);
  console.log('진행 중인 요청을 마친 뒤 콩네상점 서버를 닫습니다.');
  try {
    writeFileSync(request, '', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const deadline = Date.now() + 45_000;
  while (existsSync(request)) {
    if (Date.now() >= deadline) {
      throw new Error('종료를 요청했습니다. 서버가 진행 중인 작업을 마치고 있는지 data/local-server.log에서 확인해 주세요.');
    }
    await delay(250);
  }
  console.log('콩네상점 서버를 종료했습니다.');
}

async function verifyMail() {
  const hasSender = process.env.ORDER_SMTP_USER?.trim() && process.env.ORDER_SMTP_PASSWORD?.trim();
  if (!hasSender) throw new Error('발신 Gmail 주소와 앱 비밀번호를 모두 입력해 주세요.');
  console.log('Gmail 발신 계정에 연결하고 있습니다.');
  try {
    await createOrderMailer({ verify: true });
  } catch (error) {
    throw new Error('Gmail에 연결하지 못했습니다. 발신 주소, 앱 비밀번호와 인터넷 연결을 확인해 주세요.', { cause: error });
  }
  console.log('Gmail 연결과 인증을 확인했습니다.');
}

async function ensureServer(withMail = false) {
  let current = await serverStatus();
  if (current.status === 'occupied') throw occupiedPort();
  if (withMail) {
    await verifyMail();
    current = await serverStatus();
    if (current.status === 'occupied') throw occupiedPort();
  }
  if (current.status === 'ready') {
    if (!withMail && !current.stopping) return;
    await stopServer(current);
  }

  console.log('콩네상점 서버를 시작하고 있습니다.');
  const child = startServer();
  await once(child, 'spawn');
  child.unref();

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const next = await serverStatus();
    if (next.status === 'ready' && !next.stopping) {
      if (withMail && !next.mailEnabled) throw new Error('메일 모드로 시작하지 못했습니다. 종료 파일로 서버를 닫은 뒤 다시 실행해 주세요.');
      return;
    }
    if (next.status === 'occupied') throw occupiedPort();
    if (child.exitCode !== null || child.signalCode !== null) break;
    await delay(250);
  }
  throw new Error('서버가 시작되지 않았습니다. data/local-server.log를 확인해 주세요.');
}

try {
  checkProject();
  const action = process.argv[2] || 'start';
  if (action === 'stop') {
    await stopServer(await serverStatus());
  } else if (action === 'start' || action === 'start-with-mail') {
    await ensureServer(action === 'start-with-mail');
  } else {
    throw new Error('실행 또는 종료 파일을 다시 열어 주세요.');
  }
} catch (error) {
  console.error(error.message);
  if (error.cause?.code) console.error(error.cause.code);
  process.exitCode = 1;
}
