require('dotenv').config();
const http = require('http');
const app  = require('./src/app');

const PORT   = process.env.PORT || 3000;
const server = http.createServer(app);

const { iniciarSockets } = require('./src/sockets');
iniciarSockets(server);

server.listen(PORT, () => {
  console.log(`\nRYD Backend corriendo en http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
