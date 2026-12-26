// The small server on Bun, with nothing but its own `Bun.serve`. See README.md.
const text = "0123456789".repeat(10_000);
let calls = 0;

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  routes: {
    "/hello": { GET: () => Response.json({ hello: "world", calls: ++calls }) },
    "/text": { GET: () => new Response(text) },
  },
  fetch: () => new Response(null, { status: 404 }),
});
console.log(server.port);
