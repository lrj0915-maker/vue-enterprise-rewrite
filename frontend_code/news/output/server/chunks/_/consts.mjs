import { p as packageJSON } from './package.mjs';

const TTL = 30 * 60 * 1e3;
const Version = packageJSON.version;

export { TTL as T, Version as V };
