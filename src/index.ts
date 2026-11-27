import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { prisma } from './prisma';
import { registerHandlers } from './handlers';
import { loadQuestionBank } from './questionBank';

const PORT = Number(process.env.PORT) || 3000;
// Comma-separated list allowed, e.g. "http://localhost:3001,https://nolies.app"
const ORIGINS = (process.env.CLIENT_URL || 'http://localhost:3001')
  .split(',')
  .map((s) => s.trim());

const app = express();
app.use(cors({ origin: ORIGINS }));
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: 'connected' });
  } catch (error) {
    console.error('Database health check failed:', error);
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: ORIGINS } });

io.on('connection', (socket) => registerHandlers(io, socket));

await loadQuestionBank();

httpServer.listen(PORT, () => console.log(`No Lies! server on :${PORT}`));