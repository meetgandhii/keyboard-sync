const WebSocket = require('ws');
const PORT = process.env.PORT || 8080;

const server = new WebSocket.Server({ port: PORT });

const rooms = new Map();

server.on('connection', (ws) => {
  console.log('Client connected');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      if (data.type === 'join') {
        const roomId = data.roomId;
        if (!rooms.has(roomId)) {
          rooms.set(roomId, []);
        }
        rooms.get(roomId).push(ws);
        ws.roomId = roomId;
        
        console.log(`Client joined room: ${roomId}`);
        ws.send(JSON.stringify({ type: 'joined', roomId }));
        
        // Notify if room is full
        if (rooms.get(roomId).length === 2) {
          rooms.get(roomId).forEach(client => {
            client.send(JSON.stringify({ type: 'ready', message: 'Both players connected!' }));
          });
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
      if (room.length === 0) {
        rooms.delete(ws.roomId);
      }
    }
  });
});

console.log(`WebSocket server running on port ${PORT}`);