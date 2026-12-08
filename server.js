import http from "node:http";
import { routeRequest } from "./src/router.js";

const PORT = Number(process.env.PORT || 3404);
const server = http.createServer((req, res) => {
  routeRequest(req, res).catch((err) => {
    res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "internal_server_error", detail: err.message }));
  });
});

server.listen(PORT, () => {
  console.log(`PayRail Radar listening on http://127.0.0.1:${PORT}`);
});
