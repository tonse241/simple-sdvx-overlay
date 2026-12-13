// Positive values mean clockwise / toward the right on the USC track.
function directions(line, cfg) {
  if (!/^-?\d+ -?\d+$/.test(line)) return null;
  const xy = line.split(' ').map(Number);
  if (cfg.swapAxes) xy.reverse();
  return xy.map((v, i) => {
    if (Math.abs(v) < cfg.mouseThreshold) return 0;
    return v * ((i ? cfg.invertRight : cfg.invertLeft) ? -1 : 1);
  });
}
// Preserve slow turns without letting unrelated twitches accumulate.
function createFilter(cfg) {
  const mapping = { ...cfg, mouseThreshold: 1 };
  const pending = [0, 0], started = [0, 0];
  return (line, now = performance.now()) => {
    const delta = directions(line, mapping);
    if (!delta) return null;
    return delta.map((v, i) => {
      if (!v) return 0;
      if (now - started[i] > 45) pending[i] = 0;
      if (!pending[i] || Math.sign(pending[i]) !== Math.sign(v)) {
        // A decisive reversal must not be reduced by a pending twitch.
        if (Math.abs(v) >= cfg.mouseThreshold) pending[i] = 0;
        started[i] = now;
      }
      pending[i] += v;
      if (Math.abs(pending[i]) < cfg.mouseThreshold) return 0;
      const movement = pending[i];
      pending[i] = 0;
      return movement;
    });
  };
}
module.exports = { directions, createFilter };
