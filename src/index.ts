import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { prisma } from './prisma';
import { registerHandlers } from './handlers';
import { loadQuestionBank } from './questionBank';

const PORT = Number(process.env.PORT) || 3000;
const allowedOrigins = [
  'https://no-lies.vercel.app',
  'http://localhost:3001',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
];
const corsOptions = { origin: allowedOrigins };

const app = express();
app.use(cors(corsOptions));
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
const io = new Server(httpServer, { cors: corsOptions });

io.on('connection', (socket) => registerHandlers(io, socket));

await loadQuestionBank();

httpServer.listen(PORT, () => console.log(`No Lies! server on :${PORT}`));