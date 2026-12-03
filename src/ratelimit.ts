/** Sliding-window limiter: at most `limit` hits per key within `windowMs`. A limit of 0 means unlimited. */
export function rateLimiter(limit: number, windowMs: number) {
    const hits = new Map<string, number[]>();
    // Forget idle keys so memory doesn't grow with every address ever seen.
    setInterval(() => {
        const cutoff = Date.now() - windowMs;
        for (const [key, times] of hits) {
            const recent = times.filter((t) => t > cutoff);
            if (recent.length) hits.set(key, recent); else hits.delete(key);
        }
    }, windowMs).unref();

    return (key: string, now = Date.now()): boolean => {
        if (limit === 0) return true;
        const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
        const allowed = recent.length < limit;
        if (allowed) recent.push(now);
        hits.set(key, recent);
        return allowed;
    };
}
