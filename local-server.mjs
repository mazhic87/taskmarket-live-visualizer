// Zero-dependency local Node 20+ server running the exact same Cloudflare Worker module.
import http from 'node:http';
import worker from './src/worker.mjs';

const PORT = Number(process.env.PORT || 8787);

const server = http.createServer(async (req, res) => {
  try {
    const url = `http://127.0.0.1:${PORT}${req.url || '/'}`;
    const webReq = new Request(url, { method: req.method, headers: req.headers });
    const webRes = await worker.fetch(webReq, {}, {});
    res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.end(buf);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(String(err?.stack || err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Taskmarket Live Visualizer running locally at http://127.0.0.1:${PORT}`);
});
