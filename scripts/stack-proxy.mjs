// Imita o gateway do Supabase na stack local (scripts/stack-local.sh).
import http from "node:http";

const routes = [
  ["/rest/v1", Number(process.env.REST_PORT)],
  ["/auth/v1", Number(process.env.AUTH_PORT)],
  ["/storage/v1", Number(process.env.STORAGE_PORT)],
];

http
  .createServer((req, res) => {
    const route = routes.find(([prefix]) => req.url.startsWith(prefix));
    if (!route) {
      res.writeHead(404);
      res.end();
      return;
    }
    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: route[1],
        path: req.url.slice(route[0].length) || "/",
        method: req.method,
        headers: req.headers,
      },
      (out) => {
        res.writeHead(out.statusCode, out.headers);
        out.pipe(res);
      },
    );
    upstream.on("error", (e) => {
      res.writeHead(502);
      res.end(String(e));
    });
    req.pipe(upstream);
  })
  .listen(Number(process.env.PROXY_PORT), "127.0.0.1");
