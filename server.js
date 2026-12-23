#!/usr/bin/env node
/**
 * SKIBIDI EVOLUTION · 存档服务器
 * 纯 Node.js 实现，无第三方依赖。
 * 功能：账号注册/登录、存档读写（角色一旦选定永久锁定）、排行榜、健康检查、静态资源托管。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const SAVE_DIR = path.join(DATA_DIR, 'saves');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const ADMIN_KEY_FILE = path.join(DATA_DIR, 'admin_key.txt');
const START_TIME = Date.now();

/* ------------------------------ 管理员密钥 ------------------------------ */
function loadAdminKey() {
  if (process.env.ADMIN_KEY) return String(process.env.ADMIN_KEY);
  try {
    const k = fs.readFileSync(ADMIN_KEY_FILE, 'utf8').trim();
    if (k) return k;
  } catch (e) { /* generate below */ }
  const k = 'skadmin_' + crypto.randomBytes(12).toString('hex');
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(ADMIN_KEY_FILE, k + '\n', { mode: 0o600 }); } catch (e) { /* ignore */ }
  return k;
}
const ADMIN_KEY = loadAdminKey();

/* ------------------------------ 流量监控 ------------------------------ */
const traffic = { total: 0, buckets: new Map(), apiCounts: {} };
function recordTraffic(pathname) {
  traffic.total += 1;
  const sec = Math.floor(Date.now() / 1000);
  traffic.buckets.set(sec, (traffic.buckets.get(sec) || 0) + 1);
  if (traffic.buckets.size > 180) {
    const cutoff = sec - 150;
    for (const k of traffic.buckets.keys()) if (k < cutoff) traffic.buckets.delete(k);
  }
  const key = pathname.startsWith('/api/') ? pathname : '/static';
  traffic.apiCounts[key] = (traffic.apiCounts[key] || 0) + 1;
}
function trafficSnapshot() {
  const now = Math.floor(Date.now() / 1000);
  const last60 = [];
  for (let i = 59; i >= 0; i--) last60.push(traffic.buckets.get(now - i) || 0);
  const last5 = last60.slice(-5).reduce((a, b) => a + b, 0);
  const last60Total = last60.reduce((a, b) => a + b, 0);
  const peak = Math.max(0, ...last60);
  return {
    now,
    rps: +(last5 / 5).toFixed(2),
    last60,
    last60Total,
    peakPerSec: peak,
    total: traffic.total,
    online: onlineSessions().length,
    queue: { '1v1': (queue['1v1'] || []).length, '2v2': (queue['2v2'] || []).length },
    activeMatches: [...matches.values()].filter((m) => m.state === 'active').length,
    endpoints: Object.entries(traffic.apiCounts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([p, n]) => ({ path: p, count: n }))
  };
}

/* ------------------------------ 全服聊天 ------------------------------ */
const CHAT_FILE = path.join(DATA_DIR, 'chat.json');
let chatLog = [];
let chatSeq = 1;
try {
  const raw = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf8'));
  if (Array.isArray(raw)) { chatLog = raw.slice(-100); chatSeq = (chatLog.reduce((m, c) => Math.max(m, c.id || 0), 0) || 0) + 1; }
} catch (e) { chatLog = []; }
function persistChat() { try { writeJsonAtomic(CHAT_FILE, chatLog.slice(-100)); } catch (e) { /* ignore */ } }

/* ------------------------------ 在线会话 / 匹配 / PvP ------------------------------ */
const sessions = new Map(); // account.id -> session
const events = new Map();   // account.id -> [event]
const queue = { '1v1': [], '2v2': [] }; // arrays of account.id
const matches = new Map();  // matchId -> match
const kickedTokens = new Map(); // oldToken -> {reason, until}

function onlineSessions() {
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (now - s.lastSeen > 9000) {
      sessions.delete(id);
      for (const mode of ['1v1', '2v2']) queue[mode] = queue[mode].filter((x) => x !== id);
    }
  }
  for (const [t, k] of kickedTokens) if (k.until < now) kickedTokens.delete(t);
  return [...sessions.values()];
}
function getSession(account) {
  let s = sessions.get(account.id);
  if (!s) {
    s = {
      id: account.id, name: account.name, role: 'cameraman', stage: 0, faction: 'alliance',
      pos: { x: 0, z: 0 }, yaw: 0, hp: 100, maxHp: 100, energy: 0, pvp: false, mode: 'solo',
      matchId: null, lastSeen: Date.now(), lastChat: 0
    };
    sessions.set(account.id, s);
  }
  s.name = account.name;
  s.lastSeen = Date.now();
  return s;
}
function pushEvent(accountId, ev) {
  const arr = events.get(accountId) || [];
  arr.push(ev);
  if (arr.length > 50) arr.shift();
  events.set(accountId, arr);
}
function queuePosition(id) {
  for (const mode of ['1v1', '2v2']) {
    const idx = queue[mode].indexOf(id);
    if (idx >= 0) return { mode, size: queue[mode].length, need: mode === '1v1' ? 2 : 4 };
  }
  return null;
}
function teamSpawn(m, team, slot) {
  const baseA = [{ x: -2.5, z: 8 }, { x: 2.5, z: 8 }];
  const baseB = [{ x: -2.5, z: -8 }, { x: 2.5, z: -8 }];
  const arr = team === 'A' ? baseA : baseB;
  return arr[slot % arr.length];
}
function matchPublic(m, id) {
  const out = { id: m.id, mode: m.mode, state: m.state, team: null, scoreA: m.scoreA, scoreB: m.scoreB, killsToWin: m.killsToWin, endsAt: m.endsAt, startedAt: m.startedAt, members: [] };
  ['A', 'B'].forEach((t) => m.teams[t].forEach((pid, idx) => {
    const ss = sessions.get(pid);
    out.members.push({ id: pid, name: ss ? ss.name : (m.names && m.names[pid]) || '玩家', team: t, slot: idx, online: !!ss });
    if (pid === id) { out.team = t; out.slot = idx; }
  }));
  return out;
}
function finishMatch(m, winner) {
  if (m.state !== 'active') return;
  m.state = 'done';
  m.winner = winner || null;
  m.doneAt = Date.now();
  ['A', 'B'].forEach((t) => m.teams[t].forEach((pid) => {
    const ss = sessions.get(pid);
    if (ss) { ss.matchId = null; ss.mode = 'lobby'; }
    pushEvent(pid, { type: 'matchEnd', matchId: m.id, mode: m.mode, win: winner === t, winner: winner || null, scoreA: m.scoreA, scoreB: m.scoreB });
  }));
  const cleanT = setTimeout(() => matches.delete(m.id), 120000);
  if (cleanT.unref) cleanT.unref();
}
function tryMatch(mode) {
  const need = mode === '1v1' ? 2 : 4;
  queue[mode] = queue[mode].filter((id) => sessions.has(id));
  while (queue[mode].length >= need) {
    const picked = queue[mode].splice(0, need);
    // 随机分队
    for (let i = picked.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    const id = 'm_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex');
    const now = Date.now();
    const m = {
      id, mode, state: 'active',
      teams: { A: picked.filter((_, i) => i % 2 === 0), B: picked.filter((_, i) => i % 2 === 1) },
      names: {}, scoreA: 0, scoreB: 0,
      killsToWin: mode === '1v1' ? 3 : 5,
      startedAt: now, endsAt: now + 120000, winner: null
    };
    matches.set(id, m);
    ['A', 'B'].forEach((t) => m.teams[t].forEach((pid, slot) => {
      const ss = sessions.get(pid);
      if (!ss) return;
      m.names[pid] = ss.name;
      ss.matchId = id; ss.mode = 'match'; ss.hp = ss.maxHp; ss.pos = teamSpawn(m, t, slot);
      pushEvent(pid, { type: 'matchStart', matchId: id, mode, team: t, slot, killsToWin: m.killsToWin, endsAt: m.endsAt, spawn: teamSpawn(m, t, slot), members: [...m.teams.A, ...m.teams.B].map((x) => ({ id: x, name: (sessions.get(x) || {}).name || m.names[x] || '玩家', team: m.teams.A.includes(x) ? 'A' : 'B' })) });
    }));
  }
  return queue[mode].length;
}

fs.mkdirSync(SAVE_DIR, { recursive: true });

/* ------------------------------ 存储 ------------------------------ */

function writeJsonAtomic(file, obj) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, file);
}

let accounts = {};
try {
  const raw = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'));
  if (raw && typeof raw === 'object') accounts = raw;
} catch (e) {
  accounts = {};
}

const tokenIndex = new Map();
for (const key of Object.keys(accounts)) {
  const acc = accounts[key];
  if (acc && acc.token) tokenIndex.set(acc.token, key);
}

function persistAccounts() {
  writeJsonAtomic(ACCOUNTS_FILE, accounts);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function newToken() {
  return crypto.randomBytes(24).toString('hex');
}

function readSave(id) {
  try {
    return JSON.parse(fs.readFileSync(path.join(SAVE_DIR, `${id}.json`), 'utf8'));
  } catch (e) {
    return null;
  }
}

function writeSave(id, save) {
  writeJsonAtomic(path.join(SAVE_DIR, `${id}.json`), save);
}

/* ------------------------------ 校验 ------------------------------ */

const NAME_RE = /^[\u4e00-\u9fa5A-Za-z0-9_\-]{2,12}$/;
const FACTION_WHITELIST = new Set(['alliance', 'empire']);
const ROLE_WHITELIST = new Set(['cameraman', 'tvman', 'speakerman', 'chariot', 'titan10', 'proto1', 'toilet']);
const ROLE_MAX_STAGE = { cameraman: 4, tvman: 3, speakerman: 2, chariot: 0, titan10: 2, proto1: 0, toilet: 0 };
function maxStageForRole(role) {
  return Object.prototype.hasOwnProperty.call(ROLE_MAX_STAGE, role) ? ROLE_MAX_STAGE[role] : 3;
}

// 监控人反寄生战车（stage 4）满能量后，允许二选一进化为泰坦监控人1.0 / 原型机1号
function isCameramanBranchEvolve(existing, incomingRole) {
  return !!(existing && existing.role === 'cameraman'
    && clampInt(existing.stage, 0, 99, 0) >= 4
    && (incomingRole === 'titan10' || incomingRole === 'proto1'));
}

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function sanitizeSave(raw, account, existing) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const faction = FACTION_WHITELIST.has(src.faction)
    ? src.faction
    : (existing && existing.faction) || 'alliance';
  const role = ROLE_WHITELIST.has(src.role)
    ? src.role
    : (existing && existing.role) || null;

  // 阶段上限按角色区分：监控人 0-4（小/中/大/蜘蛛监控人/反寄生战车），音响人 0-2（小/中/大音响人），旧版独立战车固定 0
  const maxStage = maxStageForRole(role);
  const prevStage = existing ? clampInt(existing.stage, 0, maxStage, 0) : 0;
  const nextStage = clampInt(src.stage, 0, maxStage, 0);
  // 阶段只进不退（防止存档被手改回退）
  const stage = Math.min(maxStage, Math.max(prevStage, nextStage));
  // 泰坦/原型机分支：仅在监控人反寄生战车后二选一进化产生；旧分支字段统一为 null
  const branch = (role === 'titan10' || role === 'proto1') ? role : null;

  const save = {
    id: account.id,
    name: account.name,
    faction,
    role,
    stage,
    branch,
    xp: clampInt(src.xp, 0, 999999, 0),
    kills: clampInt(src.kills, 0, 9999999, 0),
    deaths: clampInt(src.deaths, 0, 9999999, 0),
    playTime: clampInt(src.playTime, 0, 99999999, 0),
    bestWave: clampInt(src.bestWave, 1, 9999, 1),
    hp: clampInt(src.hp, 0, 999999, 100),
    createdAt: (existing && existing.createdAt) || Date.now(),
    updatedAt: Date.now()
  };
  if (!save.role) save.role = null;
  if (existing && existing.role && !isCameramanBranchEvolve(existing, role)) save.role = existing.role;
  if (existing && existing.faction) save.faction = existing.faction;
  return save;
}

/* ------------------------------ HTTP 工具 ------------------------------ */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '600'
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    ...CORS_HEADERS
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 128 * 1024) {
        reject(Object.assign(new Error('PAYLOAD_TOO_LARGE'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (e) {
        reject(Object.assign(new Error('BAD_JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function authAccount(req) {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+([a-f0-9]{32,96})$/i.exec(header.trim());
  if (!match) return null;
  const key = tokenIndex.get(match[1]);
  if (!key) return null;
  return accounts[key] || null;
}

/* ------------------------------ 封号系统 ------------------------------ */
function banInfo(account) {
  if (!account || !account.banned) return null;
  const permanent = !account.banUntil;
  if (!permanent && Number(account.banUntil) <= Date.now()) {
    // 封禁到期，自动解封
    account.banned = false;
    delete account.banReason;
    delete account.banUntil;
    delete account.bannedAt;
    persistAccounts();
    return null;
  }
  return {
    reason: account.banReason || '违反游戏规则',
    permanent,
    until: permanent ? null : Number(account.banUntil),
    at: account.bannedAt || null
  };
}

function sendBanned(res, info, account) {
  const msg = info.permanent
    ? `账号已被永久封禁：${info.reason}`
    : `账号已被封禁至 ${new Date(info.until).toLocaleString('zh-CN', { hour12: false })}：${info.reason}`;
  return sendJson(res, 403, { ok: false, code: 'BANNED', message: msg, name: (account && account.name) || '', ban: info });
}

function isAdmin(req) {
  const key = String(req.headers['x-admin-key'] || '');
  const a = Buffer.from(key), b = Buffer.from(ADMIN_KEY);
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

function findAccountByName(name) {
  return accounts[String(name || '').trim().toLowerCase()] || null;
}

/* ------------------------------ 接口 ------------------------------ */

async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && (pathname === '/api/health' || pathname === '/api/ping')) {
    return sendJson(res, 200, {
      ok: true,
      server: 'SKIBIDI SAVE SERVER',
      version: '1.0.0',
      uptime: Math.floor((Date.now() - START_TIME) / 1000),
      players: Object.keys(accounts).length,
      banned: Object.values(accounts).filter((a) => !!banInfo(a)).length,
      time: new Date().toISOString()
    });
  }

  if (req.method === 'POST' && pathname === '/api/register') {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const password = String(body.pass || '');
    if (!NAME_RE.test(name)) {
      return sendJson(res, 400, { ok: false, code: 'BAD_NAME', message: '昵称需 2-12 位，仅限中文/字母/数字/下划线' });
    }
    if (password.length < 4 || password.length > 32) {
      return sendJson(res, 400, { ok: false, code: 'BAD_PASS', message: '密码需 4-32 位' });
    }
    const key = name.toLowerCase();
    if (accounts[key]) {
      return sendJson(res, 409, { ok: false, code: 'NAME_TAKEN', message: '这个昵称已被征用' });
    }
    const salt = crypto.randomBytes(12).toString('hex');
    const account = {
      id: crypto.randomUUID(),
      name,
      salt,
      hash: hashPassword(password, salt),
      token: newToken(),
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    };
    accounts[key] = account;
    persistAccounts();
    tokenIndex.set(account.token, key);
    return sendJson(res, 200, {
      ok: true,
      token: account.token,
      account: { id: account.id, name: account.name },
      save: null
    });
  }

  if (req.method === 'POST' && pathname === '/api/login') {
    const body = await readBody(req);
    const name = String(body.name || '').trim();
    const password = String(body.pass || '');
    const key = name.toLowerCase();
    const account = accounts[key];
    if (!account || account.hash !== hashPassword(password, account.salt)) {
      return sendJson(res, 401, { ok: false, code: 'BAD_CREDENTIALS', message: '昵称或密码不对' });
    }
    const bs = banInfo(account);
    if (bs) return sendBanned(res, bs, account);
    account.lastLoginAt = Date.now();
    if (!account.token) {
      account.token = newToken();
      tokenIndex.set(account.token, key);
    }
    persistAccounts();
    return sendJson(res, 200, {
      ok: true,
      token: account.token,
      account: { id: account.id, name: account.name },
      save: readSave(account.id)
    });
  }

  const account = authAccount(req);
  if (!account) {
    const m = /^Bearer\s+([a-f0-9]{32,96})$/i.exec((req.headers.authorization || '').trim());
    const kicked = m && kickedTokens.get(m[1]);
    if (kicked) return sendJson(res, 403, { ok: false, code: 'KICKED', message: '你已被管理员移出战场：' + kicked.reason, reason: kicked.reason });
    return sendJson(res, 401, { ok: false, code: 'UNAUTHORIZED', message: '登录状态失效，请重新登录' });
  }
  const banState = banInfo(account);
  if (banState) return sendBanned(res, banState, account);

  if (req.method === 'GET' && pathname === '/api/save') {
    return sendJson(res, 200, {
      ok: true,
      account: { id: account.id, name: account.name },
      save: readSave(account.id)
    });
  }

  if (req.method === 'POST' && pathname === '/api/save') {
    const body = await readBody(req);
    const existing = readSave(account.id);

    const incomingRole = body.save && body.save.role;
    if (existing && existing.role && incomingRole && incomingRole !== existing.role
      && !isCameramanBranchEvolve(existing, incomingRole)) {
      return sendJson(res, 409, { ok: false, code: 'ROLE_LOCKED', message: '角色已锁定，无法串改（这是阵营规矩）' });
    }

    const save = sanitizeSave(body.save, account, existing);
    if (!save.role) {
      return sendJson(res, 400, { ok: false, code: 'NO_ROLE', message: '请先选择角色' });
    }
    writeSave(account.id, save);
    return sendJson(res, 200, { ok: true, save });
  }

  if (req.method === 'GET' && pathname === '/api/leaderboard') {
    const rows = [];
    for (const key of Object.keys(accounts)) {
      const acc = accounts[key];
      if (banInfo(acc)) continue; // 已封号的不上排行榜
      const save = readSave(acc.id);
      if (!save || !save.role) continue;
      rows.push({
        name: acc.name,
        faction: save.faction,
        role: save.role,
        stage: save.stage,
        branch: save.branch || null,
        kills: save.kills,
        deaths: save.deaths,
        time: save.playTime,
        updatedAt: save.updatedAt
      });
    }
    rows.sort((a, b) => (b.stage - a.stage) || (b.kills - a.kills) || (a.updatedAt - b.updatedAt));
    const me = rows.findIndex((r) => r.name === account.name);
    return sendJson(res, 200, {
      ok: true,
      total: rows.length,
      me: me >= 0 ? me + 1 : null,
      top: rows.slice(0, 20)
    });
  }

  /* ---------- 全服聊天 ---------- */
  if (req.method === 'GET' && pathname === '/api/chat') {
    const u = new URL(req.url, 'http://localhost');
    const since = clampInt(u.searchParams.get('since'), 0, 1e12, 0);
    return sendJson(res, 200, { ok: true, messages: chatLog.filter((c) => c.id > since).slice(-50), online: onlineSessions().length });
  }
  if (req.method === 'POST' && pathname === '/api/chat') {
    const body = await readBody(req);
    const s = getSession(account);
    const now = Date.now();
    if (now - (s.lastChat || 0) < 900) {
      return sendJson(res, 429, { ok: false, code: 'CHAT_FAST', message: '发太快了，歇口气再发' });
    }
    const text = String(body.text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 90);
    if (!text) return sendJson(res, 400, { ok: false, code: 'EMPTY', message: '消息不能为空' });
    s.lastChat = now;
    const msg = { id: chatSeq++, n: account.name, t: text, f: s.faction, r: s.role, s: s.stage, ts: now };
    chatLog.push(msg);
    if (chatLog.length > 100) chatLog = chatLog.slice(-100);
    persistChat();
    return sendJson(res, 200, { ok: true, message: msg, online: onlineSessions().length });
  }

  /* ---------- 在线同步 / 大厅共享（位置、聊天、匹配、事件） ---------- */
  if (req.method === 'POST' && pathname === '/api/sync') {
    const body = await readBody(req);
    const s = getSession(account);
    if (ROLE_WHITELIST.has(body.role)) s.role = body.role;
    const syncMaxStage = maxStageForRole(s.role);
    s.stage = clampInt(body.stage, 0, syncMaxStage, Math.min(syncMaxStage, s.stage || 0));
    if (FACTION_WHITELIST.has(body.faction)) s.faction = body.faction;
    if (body.pos && typeof body.pos === 'object') {
      s.pos = { x: Math.max(-60, Math.min(60, Number(body.pos.x) || 0)), z: Math.max(-60, Math.min(60, Number(body.pos.z) || 0)) };
    }
    if (Number.isFinite(Number(body.yaw))) s.yaw = Number(body.yaw);
    if (Number.isFinite(Number(body.hp))) s.hp = Math.max(0, Math.min(99999, Number(body.hp)));
    if (Number.isFinite(Number(body.maxHp))) s.maxHp = Math.max(1, Math.min(99999, Number(body.maxHp)));
    // 只在没有待领取能量事件时采信客户端能量，防止覆盖服务器结算
    const pending = events.get(s.id) || [];
    const hasEnergyEv = pending.some((e) => e.type === 'energyAdd' || e.type === 'energySet' || e.type === 'pvpDied' || e.type === 'pvpKill');
    if (!hasEnergyEv && Number.isFinite(Number(body.energy))) s.energy = Math.max(0, Math.min(999999, Math.floor(Number(body.energy))));
    s.pvp = !!body.pvp;
    if (!s.matchId) s.mode = ['solo', 'lobby', 'match'].includes(body.mode) ? body.mode : 'solo';
    const online = onlineSessions();
    const chatSince = clampInt(body.chatSince, 0, 1e12, 0);
    // 若账号被踢出（会话已移除）会自动重新出现，不影响；先取事件并清空
    const myEvents = events.get(s.id) || [];
    events.delete(s.id);

    // 匹配超时结算
    for (const m of matches.values()) {
      if (m.state === 'active' && Date.now() > m.endsAt) {
        finishMatch(m, m.scoreA === m.scoreB ? null : (m.scoreA > m.scoreB ? 'A' : 'B'));
      }
    }
    let matchInfo = null;
    let matchEndedInfo = null;
    const myMatch = s.matchId ? matches.get(s.matchId) : null;
    if (myMatch) {
      if (myMatch.state === 'active') {
        matchInfo = matchPublic(myMatch, s.id);
      } else {
        matchInfo = null;
        s.matchId = null; s.mode = 'lobby';
      }
    }
    // 如果事件里有 matchEnd，把最终比分也带在 matchInfo 里
    const endEv = myEvents.find((e) => e.type === 'matchEnd');
    if (endEv) matchEndedInfo = endEv;

    const players = online.filter((o) => o.id !== s.id).map((o) => ({
      id: o.id, name: o.name, role: o.role, stage: o.stage, faction: o.faction,
      pos: o.pos, yaw: o.yaw, hp: o.hp, maxHp: o.maxHp, pvp: o.pvp, mode: o.mode, matchId: o.matchId
    }));
    return sendJson(res, 200, {
      ok: true,
      serverTime: Date.now(),
      online: online.length,
      players,
      chat: chatLog.filter((c) => c.id > chatSince).slice(-40),
      match: matchInfo,
      queue: queuePosition(s.id),
      events: myEvents,
      buff: null
    });
  }

  /* ---------- 匹配队列 ---------- */
  if (req.method === 'POST' && pathname === '/api/match/queue') {
    const body = await readBody(req);
    const mode = body.mode === '2v2' ? '2v2' : '1v1';
    const s = getSession(account);
    if (s.matchId) {
      const m = matches.get(s.matchId);
      if (m && m.state === 'active') return sendJson(res, 409, { ok: false, code: 'IN_MATCH', message: '你正在对局中' });
    }
    for (const k of ['1v1', '2v2']) queue[k] = queue[k].filter((x) => x !== account.id);
    queue[mode].push(account.id);
    tryMatch(mode);
    return sendJson(res, 200, { ok: true, mode, position: queuePosition(account.id) });
  }
  if (req.method === 'POST' && pathname === '/api/match/cancel') {
    for (const k of ['1v1', '2v2']) queue[k] = queue[k].filter((x) => x !== account.id);
    return sendJson(res, 200, { ok: true });
  }

  /* ---------- PvP 伤害 / 击杀夺能量 ---------- */
  if (req.method === 'POST' && pathname === '/api/pvp/hit') {
    const body = await readBody(req);
    const atk = getSession(account);
    const tid = String(body.targetId || '');
    if (!tid || tid === atk.id) return sendJson(res, 400, { ok: false, code: 'BAD_TARGET', message: '目标无效' });
    const tgt = onlineSessions().find((o) => o.id === tid);
    if (!tgt) return sendJson(res, 404, { ok: false, code: 'NO_TARGET', message: '对方已离线' });
    if (!atk.pvp || !tgt.pvp) return sendJson(res, 409, { ok: false, code: 'PVP_OFF', message: '对方或你关闭了对战开关' });
    const kind = String(body.kind || 'melee');
    let sameMatch = false;
    const m = atk.matchId ? matches.get(atk.matchId) : null;
    if (m && m.state === 'active') {
      if (tgt.matchId !== m.id) return sendJson(res, 409, { ok: false, code: 'MATCH_LOCK', message: '对局中只能攻击对手' });
      sameMatch = true;
      const at = m.teams.A.includes(atk.id) ? 'A' : 'B';
      const tt = m.teams.A.includes(tgt.id) ? 'A' : 'B';
      if (at === tt) return sendJson(res, 409, { ok: false, code: 'FRIENDLY', message: '不能攻击自己的队友' });
    } else if (tgt.matchId) {
      return sendJson(res, 409, { ok: false, code: 'MATCH_LOCK', message: '对方正在对局中' });
    } else {
      // 大厅规则：不能打自己阵营 3 级以下的人
      if (atk.faction === tgt.faction && (tgt.stage || 0) < 3) {
        return sendJson(res, 409, { ok: false, code: 'FRIENDLY_PROTECTED', message: '不能攻击自己阵营 3 级以下的玩家' });
      }
    }
    const dist = Math.hypot((atk.pos.x || 0) - (tgt.pos.x || 0), (atk.pos.z || 0) - (tgt.pos.z || 0));
    const maxRange = (kind === 'spiderShot' || kind === 'bullet' || kind === 'laser' || kind === 'core' || kind === 'pounce' || kind === 'cannon') ? 30 : 12;
    if (dist > maxRange) return sendJson(res, 409, { ok: false, code: 'TOO_FAR', message: '距离太远' });
    const dmg = Math.max(1, Math.min(200, Math.round(Number(body.dmg) || 10)));
    tgt.hp = Math.max(0, (Number(tgt.hp) || 0) - dmg);
    pushEvent(tgt.id, { type: 'pvpDamage', dmg, fromId: atk.id, fromName: atk.name, hp: tgt.hp });
    let killed = false, stolen = 0;
    if (tgt.hp <= 0) {
      killed = true;
      stolen = Math.max(0, Math.min(999999, Math.floor(Number(tgt.energy) || 0)));
      tgt.energy = 0;
      atk.energy = Math.min(999999, (Number(atk.energy) || 0) + stolen);
      tgt.hp = Math.max(1, tgt.maxHp || 100);
      const sp = sameMatch ? teamSpawn(m, m.teams.A.includes(tgt.id) ? 'A' : 'B', 0) : { x: 0, z: 6 };
      tgt.pos = { x: sp.x, z: sp.z };
      pushEvent(tgt.id, { type: 'pvpDied', byId: atk.id, byName: atk.name, stolen, respawn: { x: sp.x, z: sp.z }, hp: tgt.hp });
      pushEvent(atk.id, { type: 'pvpKill', victimId: tgt.id, victimName: tgt.name, stolen });
      if (sameMatch) {
        const t = m.teams.A.includes(atk.id) ? 'A' : 'B';
        if (t === 'A') m.scoreA += 1; else m.scoreB += 1;
        if (m.scoreA >= m.killsToWin || m.scoreB >= m.killsToWin) {
          finishMatch(m, m.scoreA === m.scoreB ? null : (m.scoreA > m.scoreB ? 'A' : 'B'));
        }
      }
    }
    return sendJson(res, 200, { ok: true, targetHp: tgt.hp, killed, stolen });
  }

  return sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: '接口不存在' });
}

/* ------------------------------ 管理接口（封号 / 解封 / 玩家列表） ------------------------------ */
async function handleAdmin(req, res, pathname) {
  if (!isAdmin(req)) {
    return sendJson(res, 401, { ok: false, code: 'BAD_ADMIN_KEY', message: '管理员密钥不对' });
  }
  if (req.method === 'GET' && pathname === '/api/admin/players') {
    const rows = [];
    let bannedCount = 0;
    for (const key of Object.keys(accounts)) {
      const acc = accounts[key];
      const bs = banInfo(acc);
      if (bs) bannedCount += 1;
      const save = readSave(acc.id);
      rows.push({
        name: acc.name,
        id: acc.id,
        banned: !!bs,
        ban: bs,
        createdAt: acc.createdAt || null,
        lastLoginAt: acc.lastLoginAt || null,
        role: save && save.role || null,
        faction: save && save.faction || null,
        stage: save && typeof save.stage === 'number' ? save.stage : null,
        kills: save && save.kills || 0,
        hasSave: !!(save && save.role)
      });
    }
    rows.sort((a, b) => (b.banned ? 1 : 0) - (a.banned ? 1 : 0) || (b.lastLoginAt || 0) - (a.lastLoginAt || 0));
    return sendJson(res, 200, { ok: true, total: rows.length, banned: bannedCount, players: rows, now: Date.now() });
  }
  if (req.method === 'POST' && pathname === '/api/admin/ban') {
    const body = await readBody(req);
    const acc = findAccountByName(body.name);
    if (!acc) return sendJson(res, 404, { ok: false, code: 'NO_ACCOUNT', message: '找不到这个玩家' });
    const reason = String(body.reason || '').trim().slice(0, 80) || '违反游戏规则';
    const days = Number(body.days);
    acc.banned = true;
    acc.banReason = reason;
    acc.bannedAt = Date.now();
    if (Number.isFinite(days) && days > 0) {
      acc.banUntil = Date.now() + Math.round(days * 86400000);
    } else {
      delete acc.banUntil; // 永久封禁
    }
    persistAccounts();
    return sendJson(res, 200, { ok: true, name: acc.name, ban: banInfo(acc) });
  }
  if (req.method === 'POST' && pathname === '/api/admin/unban') {
    const body = await readBody(req);
    const acc = findAccountByName(body.name);
    if (!acc) return sendJson(res, 404, { ok: false, code: 'NO_ACCOUNT', message: '找不到这个玩家' });
    acc.banned = false;
    delete acc.banReason;
    delete acc.banUntil;
    delete acc.bannedAt;
    persistAccounts();
    return sendJson(res, 200, { ok: true, name: acc.name });
  }
  if (req.method === 'GET' && pathname === '/api/admin/check') {
    return sendJson(res, 200, { ok: true, admin: true });
  }
  if (req.method === 'GET' && pathname === '/api/admin/traffic') {
    return sendJson(res, 200, { ok: true, traffic: trafficSnapshot() });
  }
  if (req.method === 'POST' && pathname === '/api/admin/kick') {
    const body = await readBody(req);
    const acc = findAccountByName(body.name);
    if (!acc) return sendJson(res, 404, { ok: false, code: 'NO_ACCOUNT', message: '找不到这个玩家' });
    const reason = String(body.reason || '').trim().slice(0, 80) || '被管理员移出战场';
    const oldToken = acc.token;
    // 注销旧 token，客户端下次请求会被 KICKED 拦截
    if (oldToken) {
      tokenIndex.delete(oldToken);
      kickedTokens.set(oldToken, { reason, name: acc.name, until: Date.now() + 10 * 60 * 1000 });
    }
    acc.token = newToken();
    tokenIndex.set(acc.token, acc.name.toLowerCase());
    persistAccounts();
    const ss = sessions.get(acc.id);
    if (ss) { ss.matchId = null; sessions.delete(acc.id); }
    for (const mode of ['1v1', '2v2']) queue[mode] = queue[mode].filter((x) => x !== acc.id);
    return sendJson(res, 200, { ok: true, name: acc.name, reason });
  }
  return sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: '管理接口不存在' });
}

/* ------------------------------ 静态资源 ------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg'
};

function serveStatic(req, res, pathname) {
  let rel = pathname;
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';
  let filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (!path.extname(rel)) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
  }
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const cache = filePath.includes(`${path.sep}vendor${path.sep}`)
    ? 'public, max-age=86400'
    : 'no-cache';
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cache
  });
  fs.createReadStream(filePath).pipe(res);
}

/* ------------------------------ 服务 ------------------------------ */

const server = http.createServer((req, res) => {
  const start = Date.now();
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname);
  } catch (e) {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  recordTraffic(pathname);

  // 跨域预检（GitHub Pages 等静态站点调用本存档服务器）
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  res.on('finish', () => {
    if (pathname.startsWith('/api/')) {
      console.log(`[${new Date().toISOString()}] ${req.method} ${pathname} ${res.statusCode} ${Date.now() - start}ms`);
    }
  });

  if (pathname.startsWith('/api/admin/')) {
    handleAdmin(req, res, pathname).catch((err) => {
      const status = err && err.status ? err.status : 500;
      console.error('Admin error:', err);
      if (!res.headersSent) sendJson(res, status, { ok: false, code: 'SERVER_ERROR', message: '服务器开小差了' });
      else res.end();
    });
    return;
  }

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch((err) => {
      const status = err && err.status ? err.status : 500;
      console.error('API error:', err);
      if (!res.headersSent) {
        sendJson(res, status, { ok: false, code: 'SERVER_ERROR', message: '服务器开小差了' });
      } else {
        res.end();
      }
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end('Method Not Allowed');
  }

  try {
    serveStatic(req, res, pathname);
  } catch (e) {
    console.error('Static error:', e);
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log('==============================================');
  console.log(' SKIBIDI EVOLUTION · 存档服务器已启动');
  console.log(` http://${HOST}:${PORT}`);
  console.log(` 数据目录: ${DATA_DIR}`);
  console.log(` 管理后台: /admin  （管理员密钥保存在 data/admin_key.txt）`);
  console.log('==============================================');
});
