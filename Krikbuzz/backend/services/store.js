import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isMongoConnected } from '../config/db.js';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';
import { Leaderboard } from '../models/Leaderboard.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { AdminConfig } from '../models/AdminConfig.js';

const DEFAULT_STORE_PATH = path.resolve(process.cwd(), 'data', 'krikbuzz-store.json');

function getStorePath() {
  return process.env.KRIKBUZZ_STORE_PATH
    ? path.resolve(process.env.KRIKBUZZ_STORE_PATH)
    : DEFAULT_STORE_PATH;
}

function emptyFileDb() {
  return {
    matches: {},
    balls: {}, // { [matchId]: Ball[] }
    predictions: {}, // { [matchId]: Prediction[] }
    leaderboard: {}, // { [matchId]: { [clientId]: entry } }
    chat: {}, // { [matchId]: ChatMessage[] }
    adminConfig: null,
  };
}

let memoryDb = null;
let flushTimer = null;

function ensureLoaded() {
  if (memoryDb) return memoryDb;
  const filePath = getStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      memoryDb = { ...emptyFileDb(), ...parsed };
      return memoryDb;
    }
  } catch (err) {
    console.warn(`[Store] Could not read ${filePath}, starting fresh: ${err.message}`);
  }
  memoryDb = emptyFileDb();
  return memoryDb;
}

function flushToDisk() {
  if (!memoryDb) return;
  const filePath = getStorePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(memoryDb), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      flushToDisk();
    } catch (err) {
      console.error('[Store] Disk flush failed:', err.message);
    }
  }, 150);
  if (typeof flushTimer.unref === 'function') {
    flushTimer.unref();
  }
}

export function resetMemoryCache() {
  memoryDb = null;
}

export async function flushStoreNow() {
  if (!isMongoConnected()) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    flushToDisk();
  }
}

export function getStorageMode() {
  return isMongoConnected() ? 'mongodb' : 'persistent-file';
}

function clone(obj) {
  return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
}

// ---------------- MATCH ----------------
export async function getMatch(matchId) {
  if (isMongoConnected()) {
    const doc = await Match.findOne({ matchId }).lean();
    return doc ? clone(doc) : null;
  }
  const db = ensureLoaded();
  return db.matches[matchId] ? clone(db.matches[matchId]) : null;
}

export async function listMatches() {
  if (isMongoConnected()) {
    const docs = await Match.find({}).sort({ updatedAt: -1 }).lean();
    return docs.map(clone);
  }
  const db = ensureLoaded();
  return Object.values(db.matches).map(clone);
}

export async function saveMatch(matchObj) {
  const payload = clone(matchObj);
  payload.updatedAt = new Date().toISOString();
  if (isMongoConnected()) {
    await Match.findOneAndUpdate(
      { matchId: payload.matchId },
      { $set: payload },
      { upsert: true, new: true }
    );
    return payload;
  }
  const db = ensureLoaded();
  db.matches[payload.matchId] = payload;
  scheduleFlush();
  return payload;
}

// ---------------- BALLS ----------------
export async function appendBall(ballObj) {
  const payload = clone(ballObj);
  if (!payload.timestamp) payload.timestamp = new Date().toISOString();
  if (isMongoConnected()) {
    const doc = await Ball.findOneAndUpdate(
      { matchId: payload.matchId, seq: payload.seq },
      { $setOnInsert: payload },
      { upsert: true, new: true }
    ).lean();
    return clone(doc);
  }
  const db = ensureLoaded();
  if (!db.balls[payload.matchId]) db.balls[payload.matchId] = [];
  const list = db.balls[payload.matchId];
  if (!list.some((b) => b.seq === payload.seq)) {
    list.push(payload);
    list.sort((a, b) => a.seq - b.seq);
    scheduleFlush();
  }
  return payload;
}

export async function updateBallCommentary(matchId, seq, commentary, source = 'gemini') {
  if (isMongoConnected()) {
    const doc = await Ball.findOneAndUpdate(
      { matchId, seq },
      { $set: { commentary, commentarySource: source } },
      { new: true }
    ).lean();
    return doc ? clone(doc) : null;
  }
  const db = ensureLoaded();
  const list = db.balls[matchId] || [];
  const found = list.find((b) => b.seq === seq);
  if (found) {
    found.commentary = commentary;
    found.commentarySource = source;
    scheduleFlush();
    return clone(found);
  }
  return null;
}

export async function getBallsSince(matchId, sinceSeq = 0, limit = 500) {
  const safeSince = Number.isFinite(Number(sinceSeq)) ? Math.max(0, Number(sinceSeq)) : 0;
  if (isMongoConnected()) {
    const docs = await Ball.find({ matchId, seq: { $gt: safeSince } })
      .sort({ seq: 1 })
      .limit(limit)
      .lean();
    return docs.map(clone);
  }
  const db = ensureLoaded();
  const list = db.balls[matchId] || [];
  return list
    .filter((b) => b.seq > safeSince)
    .sort((a, b) => a.seq - b.seq)
    .slice(0, limit)
    .map(clone);
}

export async function getAllBalls(matchId) {
  if (isMongoConnected()) {
    const docs = await Ball.find({ matchId }).sort({ seq: 1 }).lean();
    return docs.map(clone);
  }
  const db = ensureLoaded();
  return (db.balls[matchId] || []).slice().sort((a, b) => a.seq - b.seq).map(clone);
}

export async function clearMatchData(matchId) {
  if (isMongoConnected()) {
    await Promise.all([
      Ball.deleteMany({ matchId }),
      Prediction.deleteMany({ matchId }),
      Leaderboard.deleteMany({ matchId }),
      ChatMessage.deleteMany({ matchId }),
    ]);
    return;
  }
  const db = ensureLoaded();
  db.balls[matchId] = [];
  db.predictions[matchId] = [];
  db.leaderboard[matchId] = {};
  db.chat[matchId] = [];
  scheduleFlush();
}

// ---------------- PREDICTIONS ----------------
export async function createPrediction(predObj) {
  const payload = {
    ...clone(predObj),
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };

  if (isMongoConnected()) {
    const existing = await Prediction.findOne({
      matchId: payload.matchId,
      innings: payload.innings,
      over: payload.over,
      clientId: payload.clientId,
    }).lean();
    if (existing) {
      const err = new Error('You have already submitted a prediction for this over.');
      err.code = 'DUPLICATE_PREDICTION';
      throw err;
    }
    const created = await Prediction.create(payload);
    return clone(created.toObject());
  }

  const db = ensureLoaded();
  if (!db.predictions[payload.matchId]) db.predictions[payload.matchId] = [];
  const list = db.predictions[payload.matchId];
  const exists = list.some(
    (p) =>
      p.innings === payload.innings &&
      p.over === payload.over &&
      p.clientId === payload.clientId
  );
  if (exists) {
    const err = new Error('You have already submitted a prediction for this over.');
    err.code = 'DUPLICATE_PREDICTION';
    throw err;
  }
  list.push(payload);
  scheduleFlush();
  return payload;
}

export async function getPredictions(matchId, filter = {}) {
  if (isMongoConnected()) {
    const query = { matchId };
    if (filter.innings !== undefined) query.innings = filter.innings;
    if (filter.over !== undefined) query.over = filter.over;
    if (filter.clientId !== undefined) query.clientId = filter.clientId;
    if (filter.result !== undefined) query.result = filter.result;
    const docs = await Prediction.find(query).sort({ createdAt: -1 }).lean();
    return docs.map(clone);
  }
  const db = ensureLoaded();
  const list = db.predictions[matchId] || [];
  return list
    .filter((p) => {
      if (filter.innings !== undefined && p.innings !== filter.innings) return false;
      if (filter.over !== undefined && p.over !== filter.over) return false;
      if (filter.clientId !== undefined && p.clientId !== filter.clientId) return false;
      if (filter.result !== undefined && p.result !== filter.result) return false;
      return true;
    })
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(clone);
}

export async function updatePrediction(matchId, criteria, patch) {
  if (isMongoConnected()) {
    const doc = await Prediction.findOneAndUpdate(
      { matchId, ...criteria },
      { $set: patch },
      { new: true }
    ).lean();
    return doc ? clone(doc) : null;
  }
  const db = ensureLoaded();
  const list = db.predictions[matchId] || [];
  const target = list.find(
    (p) =>
      p.innings === criteria.innings &&
      p.over === criteria.over &&
      p.clientId === criteria.clientId
  );
  if (!target) return null;
  Object.assign(target, patch);
  scheduleFlush();
  return clone(target);
}

export async function lockPredictionsForOver(matchId, innings, over) {
  if (isMongoConnected()) {
    await Prediction.updateMany(
      { matchId, innings, over, locked: false },
      { $set: { locked: true } }
    );
    return;
  }
  const db = ensureLoaded();
  const list = db.predictions[matchId] || [];
  let changed = false;
  for (const p of list) {
    if (p.innings === innings && p.over === over && !p.locked) {
      p.locked = true;
      changed = true;
    }
  }
  if (changed) scheduleFlush();
}

// ---------------- LEADERBOARD ----------------
export async function upsertLeaderboardEntry(matchId, { clientId, username, pointsDelta = 0, exactDelta = 0, closestDelta = 0, predictionsDelta = 0 }) {
  const now = new Date().toISOString();
  if (isMongoConnected()) {
    const doc = await Leaderboard.findOneAndUpdate(
      { matchId, clientId },
      {
        $set: { username, updatedAt: now },
        $inc: {
          totalPoints: pointsDelta,
          correctPredictions: exactDelta,
          closestPredictions: closestDelta,
          totalPredictions: predictionsDelta,
        },
      },
      { upsert: true, new: true }
    ).lean();
    return clone(doc);
  }
  const db = ensureLoaded();
  if (!db.leaderboard[matchId]) db.leaderboard[matchId] = {};
  const map = db.leaderboard[matchId];
  if (!map[clientId]) {
    map[clientId] = {
      matchId,
      clientId,
      username,
      totalPoints: 0,
      correctPredictions: 0,
      closestPredictions: 0,
      totalPredictions: 0,
      updatedAt: now,
    };
  }
  const entry = map[clientId];
  entry.username = username || entry.username;
  entry.totalPoints += pointsDelta;
  entry.correctPredictions += exactDelta;
  entry.closestPredictions += closestDelta;
  entry.totalPredictions += predictionsDelta;
  entry.updatedAt = now;
  scheduleFlush();
  return clone(entry);
}

export async function getLeaderboard(matchId) {
  let entries = [];
  if (isMongoConnected()) {
    entries = (await Leaderboard.find({ matchId }).lean()).map(clone);
  } else {
    const db = ensureLoaded();
    entries = Object.values(db.leaderboard[matchId] || {}).map(clone);
  }

  entries.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.correctPredictions !== a.correctPredictions) return b.correctPredictions - a.correctPredictions;
    return a.username.localeCompare(b.username);
  });

  return entries.map((item, idx) => ({
    rank: idx + 1,
    clientId: item.clientId,
    username: item.username,
    totalPoints: item.totalPoints,
    correctPredictions: item.correctPredictions,
    closestPredictions: item.closestPredictions || 0,
    totalPredictions: item.totalPredictions || 0,
    updatedAt: item.updatedAt,
  }));
}

// ---------------- CHAT ----------------
export async function addChatMessage({ matchId, clientId, username, message, moderated = false }) {
  const payload = {
    id: crypto.randomUUID(),
    matchId,
    clientId,
    username,
    message,
    moderated,
    createdAt: new Date().toISOString(),
  };

  if (isMongoConnected()) {
    const created = await ChatMessage.create(payload);
    return clone(created.toObject());
  }
  const db = ensureLoaded();
  if (!db.chat[matchId]) db.chat[matchId] = [];
  db.chat[matchId].push(payload);
  // Retain latest 300 messages in file store
  if (db.chat[matchId].length > 300) {
    db.chat[matchId] = db.chat[matchId].slice(-300);
  }
  scheduleFlush();
  return payload;
}

export async function getChatMessages(matchId, limit = 80) {
  if (isMongoConnected()) {
    const docs = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.reverse().map(clone);
  }
  const db = ensureLoaded();
  const list = db.chat[matchId] || [];
  return list.slice(-limit).map(clone);
}

// ---------------- ADMIN CONFIG ----------------
export async function getAdminConfig() {
  if (isMongoConnected()) {
    const doc = await AdminConfig.findOne({ key: 'admin' }).lean();
    return doc ? clone(doc) : null;
  }
  const db = ensureLoaded();
  return db.adminConfig ? clone(db.adminConfig) : null;
}

export async function saveAdminConfig({ passwordHash, salt }) {
  const payload = {
    key: 'admin',
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };
  if (isMongoConnected()) {
    await AdminConfig.findOneAndUpdate(
      { key: 'admin' },
      { $setOnInsert: payload },
      { upsert: true, new: true }
    );
    return await getAdminConfig();
  }
  const db = ensureLoaded();
  if (!db.adminConfig) {
    db.adminConfig = payload;
    scheduleFlush();
  }
  return clone(db.adminConfig);
}
