// @ts-check
/**
 * In-memory cache handler for Next.js (data cache used by `unstable_cache`).
 *
 * Why a custom handler instead of the default file-system one:
 *  - the cache lives exactly as long as the server process: re-seeding the DB
 *    or restarting never serves data from a previous run;
 *  - tag invalidations are logged, so it is visible in the server log which
 *    entries an organizer's edit dropped (and that nothing else was touched);
 *  - with LOG_CACHE=1 every hit/miss is logged as well.
 *
 * Trade-off: with several server instances each one has its own cache
 * (a shared store such as Redis would be needed then). See README.
 */

const MAX_ENTRIES = 5000;

/**
 * @typedef {{ value: unknown; lastModified: number; tags: string[] }} Entry
 */

/** @type {Map<string, Entry>} */
const store =
  /** @type {{ __afishaCacheStore?: Map<string, Entry> }} */ (globalThis).__afishaCacheStore ??
  new Map();
/** @type {{ __afishaCacheStore?: Map<string, Entry> }} */ (globalThis).__afishaCacheStore = store;

const verbose = process.env.LOG_CACHE === "1";

/** @param {string} message */
function log(message) {
  const time = new Date().toISOString().slice(11, 23);
  console.log(`${time} [cache]   ${message}`);
}

/** @param {string[]} tags */
function describe(tags) {
  const own = tags.filter((t) => !t.startsWith("_N_T_"));
  return own.length > 0 ? own.join(",") : "(untagged)";
}

class CacheHandler {
  /** @param {unknown} _options */
  constructor(_options) {}

  /**
   * @param {string} key
   * @returns {Promise<Entry | null>}
   */
  async get(key) {
    const entry = store.get(key);
    if (!entry) {
      if (verbose) log(`miss ${key.slice(0, 12)}`);
      return null;
    }
    // refresh LRU position
    store.delete(key);
    store.set(key, entry);
    if (verbose) log(`hit  ${describe(entry.tags)}`);
    return entry;
  }

  /**
   * @param {string} key
   * @param {unknown} data
   * @param {{ tags?: string[] } | undefined} ctx
   */
  async set(key, data, ctx) {
    if (data === null || data === undefined) {
      store.delete(key);
      return;
    }
    const tags = Array.isArray(ctx?.tags) ? ctx.tags : [];
    store.delete(key);
    store.set(key, { value: data, lastModified: Date.now(), tags });
    while (store.size > MAX_ENTRIES) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
    if (verbose) log(`set  ${describe(tags)}`);
  }

  /** @param {string | string[]} tagOrTags */
  async revalidateTag(tagOrTags) {
    const tags = Array.isArray(tagOrTags) ? tagOrTags : [tagOrTags];
    let dropped = 0;
    for (const [key, entry] of store) {
      if (entry.tags.some((t) => tags.includes(t))) {
        store.delete(key);
        dropped += 1;
      }
    }
    log(`invalidate [${tags.join(", ")}] → dropped ${dropped} entr${dropped === 1 ? "y" : "ies"}`);
  }

  resetRequestCache() {}
}

module.exports = CacheHandler;
