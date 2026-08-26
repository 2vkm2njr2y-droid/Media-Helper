const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const net = require('node:net');
const http = require('node:http');
const crypto = require('node:crypto');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { pathToFileURL } = require('node:url');

function readInstalledLanguage() {
  const candidates = [
    path.join(path.dirname(process.execPath), 'language.txt'),
    path.join(__dirname, 'language.txt'),
  ];
  for (const file of candidates) {
    try {
      const value = fsSync.readFileSync(file, 'utf8').trim();
      if (value === 'en-US' || value === 'zh-CN') return value;
    } catch {}
  }
  return 'zh-CN';
}

const language = readInstalledLanguage();
const appTexts = {
  'zh-CN': { appName: '凝然媒体播放器', secureFolder: '凝然加密 · 安全查看' },
  'en-US': { appName: 'Ningran Media Player', secureFolder: 'Ningran Encryption · Secure View' },
};
const appText = appTexts[language];
app.setName(appText.appName);

// 本地媒体由用户在程序中明确打开，允许视频和音频立即播放。
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const groups = {
  video: ['.mp4', '.mkv', '.avi', '.mov', '.webm', '.m4v'],
  image: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'],
  audio: ['.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg'],
  pdf: ['.pdf']
};
const securePipe = valueAfter('--ningran-secure-pipe');
const secureSelectedId = valueAfter('--ningran-selected');
const launchPath = process.argv.find((argument) => mediaType(argument));
let secureSession = null;
const secureReadChunkBytes = 1024 * 1024;

function valueAfter(name) {
  const index = process.argv.findIndex((argument) => argument === name);
  return index >= 0 ? process.argv[index + 1] || null : null;
}

function writeFrame(socket, message) {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  const prefix = Buffer.alloc(4); prefix.writeInt32LE(body.length);
  socket.write(prefix); socket.write(body);
}

function openSecureRequest(message) {
  if (!secureSession) return Promise.reject(new Error('安全查看会话尚未建立。'));
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(`\\\\.\\pipe\\${secureSession.pipe}`);
    let buffer = Buffer.alloc(0); let responseLength = null; let finished = false;
    const fail = (error) => { if (!finished) { finished = true; socket.destroy(); reject(error); } };
    socket.setTimeout(10000, () => fail(new Error('凝然加密没有及时回应媒体请求。')));
    socket.once('error', fail);
    // 凝然加密会核对命名管道的客户端进程是否就是本次启动的播放器，
    // 因而这里不能传递密码、密匙、数据密钥或临时口令。
    socket.once('connect', () => writeFrame(socket, message));
    socket.on('data', (chunk) => {
      if (finished) return;
      buffer = Buffer.concat([buffer, chunk]);
      if (responseLength === null && buffer.length >= 4) {
        responseLength = buffer.readInt32LE(0);
        if (responseLength <= 0 || responseLength > 4 * 1024 * 1024) return fail(new Error('凝然加密返回了无效的媒体响应。'));
      }
      if (responseLength !== null && buffer.length >= responseLength + 4) {
        finished = true;
        const response = JSON.parse(buffer.subarray(4, responseLength + 4).toString('utf8'));
        const rest = buffer.subarray(responseLength + 4);
        socket.removeListener('error', fail);
        if (rest.length) socket.unshift(rest);
        resolve({ socket, response });
      }
    });
  });
}

async function openSecureRead(id, start, length) {
  const { socket, response } = await openSecureRequest({ Kind: 'read', Path: id, Start: start, Length: length });
  if (!response.Success || response.Start !== start || response.Length !== length) {
    socket.destroy();
    throw new Error(response.Error || '凝然加密没有返回完整的媒体片段。');
  }
  return socket;
}

async function copySecureRange(reply, id, start, length) {
  let position = start;
  const end = start + length;
  while (position < end) {
    const segmentLength = Math.min(secureReadChunkBytes, end - position);
    const socket = await openSecureRead(id, position, segmentLength);
    try {
      await pipeline(socket, reply, { end: false });
    } finally {
      socket.destroy();
    }
    position += segmentLength;
  }
}

async function readSecureFile(file) {
  const chunks = [];
  let position = 0;
  while (position < file.length) {
    const segmentLength = Math.min(secureReadChunkBytes, file.length - position);
    const socket = await openSecureRead(file.id, position, segmentLength);
    try {
      for await (const chunk of socket) chunks.push(chunk);
    } finally {
      socket.destroy();
    }
    position += segmentLength;
  }
  return Buffer.concat(chunks, file.length);
}

async function startSecureSession() {
  if (!securePipe) return null;
  secureSession = { pipe: securePipe, server: null, route: crypto.randomBytes(32).toString('hex'), files: [] };
  const hello = await openSecureRequest({ Kind: 'hello', Path: secureSelectedId });
  hello.socket.destroy();
  if (!hello.response.Success) {
    throw new Error(hello.response.Error || '凝然加密未确认本次安全查看连接。');
  }
  const { socket, response } = await openSecureRequest({ Kind: 'catalog', Path: secureSelectedId });
  socket.destroy();
  if (!response.Success || !Array.isArray(response.Entries)) throw new Error(response.Error || '无法读取安全媒体目录。');
  secureSession.files = response.Entries.map((entry) => ({
    path: `ningran:${entry.Id}`,
    id: entry.Id,
    name: entry.Name,
    type: entry.Kind,
    mime: entry.Mime,
    length: entry.Length,
  }));
  secureSession.server = http.createServer(async (request, reply) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const prefix = `/${secureSession.route}/media/`;
      if (request.method !== 'GET' || !url.pathname.startsWith(prefix)) { reply.writeHead(404).end(); return; }
      const id = decodeURIComponent(url.pathname.slice(prefix.length));
      const file = secureSession.files.find((entry) => entry.id === id);
      if (!file) { reply.writeHead(404).end(); return; }
      if (file.length === 0) {
        reply.writeHead(200, {
          'Content-Type': file.mime,
          'Content-Length': 0,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        }).end();
        return;
      }
      const range = /^bytes=(\d+)-(\d*)$/i.exec(request.headers.range || '');
      const start = range ? Number(range[1]) : 0;
      const end = range && range[2] ? Math.min(Number(range[2]), file.length - 1) : file.length - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= file.length) { reply.writeHead(416).end(); return; }
      const length = end - start + 1;
      reply.writeHead(range ? 206 : 200, {
        'Content-Type': file.mime,
        'Content-Length': length,
        'Accept-Ranges': 'bytes',
        ...(range ? { 'Content-Range': `bytes ${start}-${end}/${file.length}` } : {}),
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      await copySecureRange(reply, id, start, length);
      reply.end();
    } catch (error) {
      if (!reply.headersSent) reply.writeHead(503).end();
      else reply.destroy(error);
    }
  });
  await new Promise((resolve, reject) => {
    secureSession.server.once('error', reject);
    secureSession.server.listen(0, '127.0.0.1', () => { secureSession.server.removeListener('error', reject); resolve(); });
  });
  const address = secureSession.server.address();
  for (const file of secureSession.files) file.url = `http://127.0.0.1:${address.port}/${secureSession.route}/media/${encodeURIComponent(file.id)}`;
  return secureSession;
}

function mediaType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return Object.entries(groups).find(([, extensions]) => extensions.includes(extension))?.[0] || null;
}

async function getMediaFiles(folder) {
  const entries = await fs.readdir(folder, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const filePath = path.join(folder, entry.name);
      const type = mediaType(filePath);
      return type && { path: filePath, name: entry.name, type, url: pathToFileURL(filePath).href };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));
}

function atomHeader(buffer, offset, limit) {
  if (offset + 8 > limit) return null;
  let size = buffer.readUInt32BE(offset);
  const type = buffer.toString('ascii', offset + 4, offset + 8);
  let headerSize = 8;
  if (size === 1) {
    if (offset + 16 > limit) return null;
    size = Number(buffer.readBigUInt64BE(offset + 8));
    headerSize = 16;
  } else if (size === 0) size = limit - offset;
  if (!Number.isFinite(size) || size < headerSize || offset + size > limit) return null;
  return { type, offset, size, headerSize, contentStart: offset + headerSize, end: offset + size };
}

function childAtoms(buffer, parent) {
  const children = [];
  for (let offset = parent.contentStart; offset + 8 <= parent.end;) {
    const atom = atomHeader(buffer, offset, parent.end);
    if (!atom) break;
    children.push(atom); offset = atom.end;
  }
  return children;
}

function findAtom(buffer, parent, wantedType) {
  for (const atom of childAtoms(buffer, parent)) {
    if (atom.type === wantedType) return atom;
    if (['trak', 'mdia', 'minf', 'stbl', 'edts'].includes(atom.type)) {
      const nested = findAtom(buffer, atom, wantedType);
      if (nested) return nested;
    }
  }
  return null;
}

function trackRotation(buffer, track) {
  const handler = findAtom(buffer, track, 'hdlr');
  if (!handler || handler.contentStart + 12 > handler.end || buffer.toString('ascii', handler.contentStart + 8, handler.contentStart + 12) !== 'vide') return 0;
  const tkhd = findAtom(buffer, track, 'tkhd');
  if (!tkhd || tkhd.contentStart + 4 > tkhd.end) return 0;
  const version = buffer[tkhd.contentStart];
  const matrixOffset = tkhd.contentStart + (version === 1 ? 52 : 40);
  if (matrixOffset + 20 > tkhd.end) return 0;
  const a = buffer.readInt32BE(matrixOffset);
  const b = buffer.readInt32BE(matrixOffset + 4);
  const c = buffer.readInt32BE(matrixOffset + 12);
  const d = buffer.readInt32BE(matrixOffset + 16);
  const unit = 65536;
  if (Math.abs(a) < 512 && Math.abs(d) < 512 && b > unit / 2 && c < -unit / 2) return 90;
  if (Math.abs(a) < 512 && Math.abs(d) < 512 && b < -unit / 2 && c > unit / 2) return 270;
  if (a < -unit / 2 && d < -unit / 2) return 180;
  return 0;
}

async function videoRotation(filePath) {
  if (!['.mp4', '.mov', '.m4v'].includes(path.extname(filePath).toLowerCase())) return 0;
  const handle = await fs.open(filePath, 'r');
  try {
    const { size: fileSize } = await handle.stat();
    for (let offset = 0; offset + 8 <= fileSize;) {
      const head = Buffer.alloc(16);
      await handle.read(head, 0, head.length, offset);
      let atomSize = head.readUInt32BE(0); let headerSize = 8;
      if (atomSize === 1) { atomSize = Number(head.readBigUInt64BE(8)); headerSize = 16; }
      else if (atomSize === 0) atomSize = fileSize - offset;
      if (!Number.isFinite(atomSize) || atomSize < headerSize || offset + atomSize > fileSize) break;
      if (head.toString('ascii', 4, 8) === 'moov' && atomSize <= 64 * 1024 * 1024) {
        const moov = Buffer.alloc(atomSize);
        await handle.read(moov, 0, atomSize, offset);
        const root = { contentStart: headerSize, end: atomSize };
        for (const track of childAtoms(moov, root).filter((atom) => atom.type === 'trak')) {
          const rotation = trackRotation(moov, track);
          if (rotation) return rotation;
        }
        return 0;
      }
      offset += atomSize;
    }
  } catch { return 0; } finally { await handle.close(); }
  return 0;
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#171719',
    title: appText.appName,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  window.loadFile('index.html');
}

app.whenReady().then(async () => {
  try { await startSecureSession(); }
  catch (error) {
    console.error('无法启动凝然加密安全查看：', error);
    app.quit();
    return;
  }
  ipcMain.handle('choose-folder', async () => {
    const answer = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    return answer.canceled ? null : { folder: answer.filePaths[0], files: await getMediaFiles(answer.filePaths[0]) };
  });
  ipcMain.handle('language', async () => language);
  ipcMain.handle('read-folder', async (_, folder) => ({ folder, files: await getMediaFiles(folder) }));
  ipcMain.handle('read-binary', async (_, filePath) => {
    const secureFile = secureSession?.files.find((file) => file.path === filePath);
    if (!secureFile) return fs.readFile(filePath);
    return readSecureFile(secureFile);
  });
  ipcMain.handle('video-rotation', async (_, filePath) => secureSession?.files.some((file) => file.path === filePath) ? 0 : videoRotation(filePath));
  ipcMain.handle('launch-file', async () => {
    if (secureSession) {
      return {
        folder: appText.secureFolder,
        files: secureSession.files,
        selectedPath: secureSession.files.find((file) => file.id === secureSelectedId)?.path || secureSession.files[0]?.path || null,
      };
    }
    if (!launchPath) return null;
    try {
      const folder = path.dirname(launchPath);
      const files = await getMediaFiles(folder);
      return { folder, files, selectedPath: launchPath };
    } catch { return null; }
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { try { secureSession?.server?.close(); } catch {} });
