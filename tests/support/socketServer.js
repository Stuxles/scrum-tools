/** A real Socket.IO server with real clients, for the tests that go over the wire. */

import { before, after, beforeEach } from 'node:test';
import http from 'http';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { initBroadcast } from '../../src/utils/broadcast.js';
import { initSocketHandlers } from '../../src/socket/index.js';
import { rooms, deleteRoom } from '../../src/store/rooms.js';

/**
 * Call inside a describe(): one server for the suite, no clients or rooms left between tests.
 * @returns {{ createClient: () => import('socket.io-client').Socket, io: import('socket.io').Server }}
 */
export function useSocketServer() {
  const httpServer = http.createServer();
  const io = new Server(httpServer, { cors: { origin: '*', methods: ['GET', 'POST'] } });
  const clients = [];

  function cleanUp() {
    for (const client of clients) client.disconnect();
    clients.length = 0;
    for (const roomId of Object.keys(rooms)) deleteRoom(roomId);
  }

  before(() => new Promise((resolve) => {
    initBroadcast(io);
    initSocketHandlers(io);
    httpServer.listen(0, '127.0.0.1', resolve);
  }));
  beforeEach(cleanUp);
  after(() => {
    cleanUp();
    io.close();
    httpServer.close();
  });

  function createClient() {
    const { port } = httpServer.address();
    const client = connect(`http://127.0.0.1:${port}`, { forceNew: true, transports: ['websocket', 'polling'] });
    clients.push(client);
    return client;
  }

  return { createClient, io };
}

export function waitForConnect(client) {
  return new Promise((resolve, reject) => {
    if (client.connected) return resolve();
    client.once('connect', resolve);
    client.once('connect_error', reject);
  });
}

export function onceEvent(client, event) {
  return new Promise((resolve) => client.once(event, resolve));
}

/** Resolve with the first room-state for which `predicate(room)` holds. */
export function waitForRoomState(client, predicate, label = 'a matching room-state', timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off('room-state', handler);
      reject(new Error(`timed out waiting for: ${label}`));
    }, timeoutMs);
    const handler = ({ room }) => {
      if (!predicate(room)) return;
      clearTimeout(timer);
      client.off('room-state', handler);
      resolve(room);
    };
    client.on('room-state', handler);
  });
}
