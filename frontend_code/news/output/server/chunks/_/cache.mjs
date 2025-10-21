import { _ as _sources } from './sources.mjs';
import { f as useDatabase, l as logger } from './nitro.mjs';
import process from 'node:process';

const sources = _sources;

var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, key + "" , value);
class Cache {
  constructor(db) {
    __publicField(this, "db");
    this.db = db;
  }
  async init() {
    await this.db.prepare(`
      CREATE TABLE IF NOT EXISTS cache (
        id TEXT PRIMARY KEY,
        updated INTEGER,
        data TEXT
      );
    `).run();
    logger.success(`init cache table`);
  }
  async set(key, value) {
    const now = Date.now();
    await this.db.prepare(
      `INSERT OR REPLACE INTO cache (id, data, updated) VALUES (?, ?, ?)`
    ).run(key, JSON.stringify(value), now);
    logger.success(`set ${key} cache`);
  }
  async get(key) {
    const row = await this.db.prepare(`SELECT id, data, updated FROM cache WHERE id = ?`).get(key);
    if (row) {
      logger.success(`get ${key} cache`);
      return {
        id: row.id,
        updated: row.updated,
        items: JSON.parse(row.data)
      };
    }
  }
  async getEntire(keys) {
    var _a;
    const keysStr = keys.map((k) => `id = '${k}'`).join(" or ");
    const res = await this.db.prepare(`SELECT id, data, updated FROM cache WHERE ${keysStr}`).all();
    const rows = (_a = res.results) != null ? _a : res;
    if (rows == null ? void 0 : rows.length) {
      logger.success(`get entire (...) cache`);
      return rows.map((row) => ({
        id: row.id,
        updated: row.updated,
        items: JSON.parse(row.data)
      }));
    } else {
      return [];
    }
  }
  async delete(key) {
    return await this.db.prepare(`DELETE FROM cache WHERE id = ?`).run(key);
  }
}
async function getCacheTable() {
  try {
    const db = useDatabase();
    if (process.env.ENABLE_CACHE === "false") return;
    const cacheTable = new Cache(db);
    if (process.env.INIT_TABLE !== "false") await cacheTable.init();
    return cacheTable;
  } catch (e) {
    logger.error("failed to init database ", e);
  }
}

export { getCacheTable as g, sources as s };
