/**
 * Socket.IO singleton so any controller/service can emit real-time events
 * without needing to pass the `io` instance around everywhere.
 */
let ioInstance = null;

function initSocket(server, clientUrl) {
  const { Server } = require('socket.io');
  ioInstance = new Server(server, {
    cors: {
      origin: clientUrl || '*',
      methods: ['GET', 'POST'],
    },
  });

  ioInstance.on('connection', (socket) => {
    console.log('🔌 Dashboard client connected:', socket.id);

    socket.on('disconnect', () => {
      console.log('🔌 Dashboard client disconnected:', socket.id);
    });
  });

  return ioInstance;
}

function getIO() {
  if (!ioInstance) {
    throw new Error('Socket.IO not initialized. Call initSocket(server) first.');
  }
  return ioInstance;
}

module.exports = { initSocket, getIO };
