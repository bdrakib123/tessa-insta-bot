const tls = require("tls");

module.exports = function pingServer(host, timeoutMs = 3000) {
  return new Promise(resolve => {
    const startedAt = process.hrtime.bigint();
    let settled = false;
    let socket;

    const finish = value => {
      if (settled) return;
      settled = true;
      if (socket && !socket.destroyed) socket.destroy();
      resolve(value);
    };

    try {
      socket = tls.connect({ host, port: 443, servername: host });
      socket.setTimeout(timeoutMs);
      socket.once("secureConnect", () => {
        const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
        finish(elapsedMs);
      });
      socket.once("timeout", () => finish(null));
      socket.once("error", () => finish(null));
    } catch {
      finish(null);
    }
  });
};
