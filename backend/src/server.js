const app = require('./app');
const attachTranscriptionSocket = require('./sockets/transcriptionSocket');
const { port, nodeEnv, corsOrigins } = require('./config/env');

const server = app.listen(port, () => {
  console.log(`SpeechFlow API running on http://localhost:${port} (${nodeEnv})`);
  console.log(`Allowed frontend origin(s): ${corsOrigins.join(', ')}`);
  console.log(`Live transcription WebSocket: ws://localhost:${port}/ws/transcribe`);
});

attachTranscriptionSocket(server);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Change PORT in .env and try again.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
