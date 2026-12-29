/**
 * Makes races repeatable: a transaction holds a row lock, the test waits until PostgreSQL itself
 * reports that the other requests are queued behind it, and only then lets go.
 */
export function lockTools(prisma) {
  const waiting = async (count) => {
    for (let i = 0; i < 400; i++) {
      const [{ n }] = await prisma.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (n >= count) return;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`${count} requests were expected to wait for a lock`);
  };
  /** Runs `work` in an open transaction. The returned function commits it. */
  const hold = async (work) => {
    let release;
    let ready;
    const released = new Promise((resolve) => { release = resolve; });
    const started = new Promise((resolve) => { ready = resolve; });
    const done = prisma.$transaction(async (db) => { await work(db); ready(); await released; }, { timeout: 20_000 });
    await Promise.race([started, done]);
    return async () => { release(); await done; };
  };
  return { waiting, hold };
}
