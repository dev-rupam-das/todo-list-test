const path = require("path");
const dotenv = require("dotenv");
const { createSocketServer } = require("./socketServer");

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

async function main() {
  const port = Number(process.env.SOCKET_SERVER_PORT || process.env.PORT || 4001);
  const host = process.env.SOCKET_SERVER_HOST || "0.0.0.0";
  const { server } = await createSocketServer();

  server.listen(port, host, () => {
    console.log(`Socket.IO server listening on http://${host}:${port}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
