const WebSocket = require('ws');
const PORT = process.env.PORT || 8080;

const server = new WebSocket.Server({ port: PORT });

const rooms = new Map();

server.on('connection', (ws) => {
  console.log('Client connected');
  
  // Keep connection alive
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      // Handle ping to keep connection alive
      if (data.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }
      
      if (data.type === 'join') {
        const roomId = data.roomId;
        if (!rooms.has(roomId)) {
          rooms.set(roomId, []);
        }
        rooms.get(roomId).push(ws);
        ws.roomId = roomId;
        
        console.log(`Client joined room: ${roomId}. Room now has ${rooms.get(roomId).length} clients`);
        ws.send(JSON.stringify({ type: 'joined', roomId }));
        
        // Notify if room is full
        if (rooms.get(roomId).length === 2) {
          console.log(`Room ${roomId} is now full - sending ready signal`);
          rooms.get(roomId).forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({ type: 'ready', message: 'Both players connected!' }));
            }
          });
        } else if (rooms.get(roomId).length > 2) {
          console.log(`Warning: Room ${roomId} has more than 2 clients`);
        }
      } else if (data.type === 'keydown' || data.type === 'keyup') {
        // Broadcast to other client in the same room
        if (ws.roomId && rooms.has(ws.roomId)) {
          rooms.get(ws.roomId).forEach(client => {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              client.send(message);
            }
          });
        }
      }
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });
  
  ws.on('close', () => {
    console.log('Client disconnected');
    if (ws.roomId && rooms.has(ws.roomId)) {
      const room = rooms.get(ws.roomId);
      const index = room.indexOf(ws);
      if (index > -1) {
        room.splice(index, 1);
      }
      console.log(`Client left room ${ws.roomId}. Room now has ${room.length} clients`);
      if (room.length === 0) {
        rooms.delete(ws.roomId);
        console.log(`Room ${ws.roomId} deleted (empty)`);
      }
    }
  });
});

// Heartbeat to detect broken connections
const interval = setInterval(() => {
  server.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      console.log('Terminating dead connection');
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

server.on('close', () => {
  clearInterval(interval);
});

console.log(`WebSocket server running on port ${PORT}`);