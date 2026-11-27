// Run with: npx tsx src/dev/smoke.ts   (server must be running)
// Needs: npm i -D socket.io-client
import { io } from 'socket.io-client';

const URL = 'http://localhost:3000';
const emit = (s: any, event: string, payload?: any) =>
  new Promise<any>((resolve) => s.emit(event, payload, resolve));

async function main() {
  const host = io(URL);
  const b = io(URL);
  const c = io(URL);

  host.on('room:state', (v) =>
    console.log('[host sees]', v.phase, v.players.map((p: any) => p.name + (p.connected ? '' : ' (away)')))
  );

  const created = await emit(host, 'room:create', {
    name: 'Fiyin',
    config: {
      modes: ['MOST_LIKELY_TO', 'HOT_TAKES'],
      rounds: 5,
      contentLevel: 'GENERAL',
    },
  });
  console.log('created', created);

  console.log('join B', await emit(b, 'room:join', { code: created.code, name: 'Tunde' }));
  const cj = await emit(c, 'room:join', { code: created.code, name: 'Ada' });
  console.log('join C', cj);

  console.log('bad code', await emit(b, 'room:join', { code: 'ZZZZ', name: 'X' }));
  console.log('non-host start', await emit(b, 'host:start'));

  // Simulate C dropping and rejoining with their token
  c.disconnect();
  await new Promise((r) => setTimeout(r, 300));
  const c2 = io(URL);
  console.log('rejoin C', await emit(c2, 'room:rejoin', { code: created.code, playerToken: cj.playerToken }));

  console.log('host start', await emit(host, 'host:start'));
  await new Promise((r) => setTimeout(r, 500));
  process.exit(0);
}

main();