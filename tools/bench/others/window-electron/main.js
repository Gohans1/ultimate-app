// The small window in Electron, with the settings its own guides on speed and safety recommend.
// WINDOW_PAGE="?pages=10&lazy" chooses the pages. Copied into resources/app beside the folder `page`.
const { app, BrowserWindow, Menu, protocol, net } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

Menu.setApplicationMenu(null);
app.enableSandbox();
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, codeCache: true } }]);

const pages = path.join(__dirname, "page");

app.whenReady().then(() => {
  protocol.handle("app", (request) => {
    const file = path.join(pages, decodeURIComponent(new URL(request.url).pathname));
    if (!file.startsWith(pages + path.sep)) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const window = new BrowserWindow({ width: 900, height: 600, useContentSize: true, title: "Small window", backgroundColor: "#100f0f" });
  window.loadURL(`app://window/index.html${process.env.WINDOW_PAGE ?? ""}`);
});
app.on("window-all-closed", () => app.quit());
