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
        winnerTime: null,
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

  // 司会者がプレイリスト情報を登録
  socket.on('setTotalTracks', ({ roomId, totalTracks }) => {
    const room = rooms[roomId];
    if (!room) return;
    room.totalTracks = totalTracks;
    room.currentIndex = 0;
    updateRoomState(roomId);
  });

  // 司会者から1曲分の音声データを受信して配信
  socket.on('sendTrackData', ({ roomId, trackIndex, audioData, title }) => {
    const room = rooms[roomId];
    if (!room) return;

    room.currentIndex = trackIndex;
    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;

    io.to(roomId).emit('trackLoaded', {
      trackIndex: room.currentIndex + 1,
      totalTracks: room.totalTracks,
      audioData: audioData
    });

    socket.emit('hostTrackTitle', { title });
  });

  // 出題（再生）
  socket.on('startPlay', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;
    io.to(roomId).emit('play');
  });

  // 早押し（再生開始からの経過秒数 elapsedTime を受け取る）
  socket.on('buzz', ({ roomId, elapsedTime }) => {
    const room = rooms[roomId];
    if (!room) return;

    const timeSec = Number(elapsedTime);

    if (!room.isBuzzed) {
      // 1番目に押した人
      room.isBuzzed = true;
      room.currentBuzzer = socket.id;
      room.winnerTime = timeSec;

      io.to(roomId).emit('buzzed', {
        winnerId: socket.id,
        winnerName: socket.userName,
        elapsedTime: timeSec.toFixed(2)
      });
    } else if (socket.id !== room.currentBuzzer && room.winnerTime !== null) {
      // すでに誰かが押した後、1.0秒以内の僅差で押された場合
      const diff = timeSec - room.winnerTime;
      if (diff >= 0 && diff <= 1.0) {
        io.to(roomId).emit('nearMiss', {
          userName: socket.userName,
          elapsedTime: timeSec.toFixed(2),
          diff: diff.toFixed(2)
        });
      }
    }
  });

  // 正誤判定（正解:+1 / 不正解:-1）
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

    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;

    io.to(roomId).emit('judged', {
      isCorrect,
      winnerName: targetUser ? targetUser.name : ''
    });

    updateRoomState(roomId);
  });

  // スルー（ポイント増減なしで早押し状態を解除）
  socket.on('throughBuzz', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;

    io.to(roomId).emit('buzzCleared');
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
