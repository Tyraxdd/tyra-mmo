// A small WebSocket server, so the game server needs nothing but Node itself.
'use strict';

const http = require('http');
const crypto = require('crypto');

const MAX_MESSAGE = 16 * 1024;        // nothing a player sends is bigger
const MAX_BACKLOG = 4 * 1024 * 1024;  // a connection that cannot keep up is dropped

function createSocketServer(onConnect) {
  const server = http.createServer((req, res) => { res.writeHead(404); res.end(); });   // no files are served
  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') return socket.destroy();
    const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    socket.setNoDelay(true);
    let buffer = Buffer.alloc(0), parts = [], open = true;
    const conn = {
      address: socket.remoteAddress,
      onMessage: () => {}, onClose: () => {},
      send(text) {
        if (!open) return;
        if (socket.writableLength > MAX_BACKLOG) return conn.close();
        const data = Buffer.from(text), n = data.length;
        let head;
        if (n < 126) head = Buffer.from([0x81, n]);
        else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(n, 2); }
        else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
        socket.write(Buffer.concat([head, data]));
      },
      close() {
        if (!open) return;
        open = false;
        socket.destroy();
        conn.onClose();
      },
    };
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      while (open && buffer.length >= 2) {
        const fin = buffer[0] & 0x80, op = buffer[0] & 0x0f, masked = buffer[1] & 0x80;
        let length = buffer[1] & 0x7f, at = 2;
        if (length === 126) { if (buffer.length < 4) return; length = buffer.readUInt16BE(2); at = 4; }
        if (length === 127 || length > MAX_MESSAGE || !masked) return conn.close();
        if (buffer.length < at + 4 + length) return;
        const mask = buffer.subarray(at, at + 4), data = Buffer.from(buffer.subarray(at + 4, at + 4 + length));
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
        buffer = buffer.subarray(at + 4 + length);
        if (op === 8) return conn.close();
        if (op === 9) { socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data])); continue; }
        if (op === 10) continue;
        parts.push(data);
        if (parts.reduce((sum, d) => sum + d.length, 0) > MAX_MESSAGE) return conn.close();
        if (fin) { const text = Buffer.concat(parts).toString(); parts = []; conn.onMessage(text); }
      }
    });
    socket.on('error', () => conn.close());
    socket.on('close', () => conn.close());
    onConnect(conn);
  });
  return server;
}

module.exports = { createSocketServer };
