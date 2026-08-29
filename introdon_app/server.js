const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e8 });

app.use(express.static('public'));

const rooms = {};

io.on('connection', (socket) => {
  // ルーム参加
  socket.on('joinRoom', ({ roomId, userName, isHost }) => {
    socket.join(roomId);
    socket.roomId = roomId;
    socket.userName = userName;
    socket.isHost = isHost;

    if (!rooms[roomId]) {
      rooms[roomId] = {
        users: {},
        isBuzzed: false,
        currentBuzzer: null,
        totalTracks: 0,
        currentIndex: 0
      };
    }

    rooms[roomId].users[socket.id] = {
      name: userName,
      score: 0,
      isHost: isHost
    };

    updateRoomState(roomId);
  });

  // 司会者がプレイリスト情報を登録（件数のみ保持）
  socket.on('setTotalTracks', ({ roomId, totalTracks }) => {
    const room = rooms[roomId];
    if (!room) return;
    room.totalTracks = totalTracks;
    room.currentIndex = 0;
    updateRoomState(roomId);
  });

  // 司会者から現在の1曲分の音声データを受信して全員に配信
  socket.on('sendTrackData', ({ roomId, trackIndex, audioData, title }) => {
    const room = rooms[roomId];
    if (!room) return;

    room.currentIndex = trackIndex;
    room.isBuzzed = false;
    room.currentBuzzer = null;

    // 全員へ出題通知（曲名は送信しない）
    io.to(roomId).emit('trackLoaded', {
      trackIndex: room.currentIndex + 1,
      totalTracks: room.totalTracks,
      audioData: audioData
    });

    // 司会者だけに曲名を通知
    socket.emit('hostTrackTitle', { title });
  });

  // 出題（再生）
  socket.on('startPlay', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    room.isBuzzed = false;
    room.currentBuzzer = null;
    io.to(roomId).emit('play');
  });

  // 早押し
  socket.on('buzz', (roomId) => {
    const room = rooms[roomId];
    if (room && !room.isBuzzed) {
      room.isBuzzed = true;
      room.currentBuzzer = socket.id;
      
      io.to(roomId).emit('buzzed', {
        winnerId: socket.id,
        winnerName: socket.userName
      });
    }
  });

  // 正誤判定
  socket.on('judge', ({ roomId, isCorrect }) => {
    const room = rooms[roomId];
    if (!room || !room.currentBuzzer) return;

    const targetUser = room.users[room.currentBuzzer];
    if (targetUser) {
      if (isCorrect) {
        targetUser.score += 1;
      } else {
        targetUser.score -= 1;
      }
    }

    io.to(roomId).emit('judged', {
      isCorrect,
      winnerName: targetUser ? targetUser.name : ''
    });

    updateRoomState(roomId);
  });

  // 切断処理
  socket.on('disconnect', () => {
    if (socket.roomId && rooms[socket.roomId]) {
      delete rooms[socket.roomId].users[socket.id];
      updateRoomState(socket.roomId);
    }
  });

  function updateRoomState(roomId) {
    const room = rooms[roomId];
    if (!room) return;
    io.to(roomId).emit('roomStateUpdate', {
      users: Object.values(room.users),
      currentIndex: room.currentIndex,
      totalTracks: room.totalTracks
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
