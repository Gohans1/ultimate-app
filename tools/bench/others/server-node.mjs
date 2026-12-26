// The small server on Node.js, with nothing but its own `http`. See README.md.
import { createServer } from "node:http";

const text = "0123456789".repeat(10_000);
let calls = 0;

const server = createServer((request, response) => {
  if (request.method === "GET" && request.url === "/hello") {
    const body = JSON.stringify({ hello: "world", calls: ++calls });
    response.writeHead(200, { "content-type": "application/json", "content-length": Buffer.byteLength(body) }).end(body);
  } else if (request.method === "GET" && request.url === "/text") {
    response.writeHead(200, { "content-type": "text/plain; charset=utf-8", "content-length": text.length }).end(text);
  } else {
    response.writeHead(404).end();
  }
});
server.listen(0, "127.0.0.1", () => console.log(server.address().port));
