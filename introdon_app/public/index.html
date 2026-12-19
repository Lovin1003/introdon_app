const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e8 });

app.use(express.static('public'));

const rooms = {};

function createDefaultRoom() {
  return {
    users: {}, // socket.id -> { id, name, score, correctCount, wrongCount, isHost, isReady }
    isNoHostMode: false,
    isBuzzed: false,
    currentBuzzer: null,
    winnerTime: null,
    totalTracks: 0,
    currentIndex: 0,
    phase: 'lobby' // 'lobby' | 'ready_wait' | 'countdown_2s' | 'playing' | 'buzzed' | 'judged'
  };
}

io.on('connection', (socket) => {
  // 部屋を作る（作成者は自動で出題者として参加）
  socket.on('createRoom', ({ roomId, userName }) => {
    const cleanRoomId = (roomId || '').trim();
    const cleanName = (userName || '').trim();
    if (!cleanRoomId || !cleanName) return;

    socket.join(cleanRoomId);
    socket.roomId = cleanRoomId;
    socket.userName = cleanName;

    if (!rooms[cleanRoomId]) {
      rooms[cleanRoomId] = createDefaultRoom();
    }

    const room = rooms[cleanRoomId];
    room.users[socket.id] = {
      id: socket.id,
      name: cleanName,
      score: 0,
      correctCount: 0,
      wrongCount: 0,
      isHost: true,
      isReady: false
    };

    socket.emit('joinedSuccess', {
      roomId: cleanRoomId,
      userName: cleanName,
      isHost: true,
      isNoHostMode: room.isNoHostMode
    });

    broadcastRoomState(cleanRoomId);
  });

  // 部屋に入る
  socket.on('joinRoom', ({ roomId, userName }) => {
    const cleanRoomId = (roomId || '').trim();
    const cleanName = (userName || '').trim();
    if (!cleanRoomId || !cleanName) return;

    socket.join(cleanRoomId);
    socket.roomId = cleanRoomId;
    socket.userName = cleanName;

    if (!rooms[cleanRoomId]) {
      rooms[cleanRoomId] = createDefaultRoom();
    }

    const room = rooms[cleanRoomId];
    room.users[socket.id] = {
      id: socket.id,
      name: cleanName,
      score: 0,
      correctCount: 0,
      wrongCount: 0,
      isHost: false,
      isReady: false
    };

    socket.emit('joinedSuccess', {
      roomId: cleanRoomId,
      userName: cleanName,
      isHost: false,
      isNoHostMode: room.isNoHostMode
    });

    broadcastRoomState(cleanRoomId);
  });

  // 曲リスト登録（出題を押すまで曲名は隠す）
  socket.on('setPlaylistMeta', ({ roomId, totalTracks }) => {
    const room = rooms[roomId];
    if (!room) return;
    room.totalTracks = totalTracks;
    room.currentIndex = 0;
    room.phase = 'ready_wait';
    resetReadyStates(room);
    broadcastRoomState(roomId);
  });

  // 出題者が「回答者として参加」を押して出題者なしモードへ切り替え
  socket.on('switchToNoHostMode', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    room.isNoHostMode = true;
    if (room.users[socket.id]) {
      room.users[socket.id].isHost = false;
      room.users[socket.id].isReady = false;
    }
    io.to(roomId).emit('noHostModeEnabled', {
      targetUserId: socket.id
    });
    broadcastRoomState(roomId);
  });

  // 1曲分の音声データをルームへ配信（曲名は出題時まで非公開）
  socket.on('sendTrackData', ({ roomId, trackIndex, audioData, title }) => {
    const room = rooms[roomId];
    if (!room) return;

    room.currentIndex = trackIndex;
    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;
    room.phase = 'ready_wait';
    resetReadyStates(room);

    io.to(roomId).emit('trackLoaded', {
      trackIndex: room.currentIndex + 1,
      totalTracks: room.totalTracks,
      audioData,
      title
    });

    broadcastRoomState(roomId);
  });

  // 各自の早押しボタン押下：準備OK / 出題開始 / 早押し(Answer)
  socket.on('buttonAction', ({ roomId, mode, elapsedTime }) => {
    const room = rooms[roomId];
    if (!room) return;

    const user = room.users[socket.id];
    if (!user) return;

    if (mode === 'ready') {
      if (room.phase !== 'ready_wait' && room.phase !== 'judged') return;
      user.isReady = true;
      broadcastRoomState(roomId);

      const players = Object.values(room.users).filter(u => room.isNoHostMode || !u.isHost);
      const allReady = players.length > 0 && players.every(u => u.isReady);

      if (allReady && room.totalTracks > 0) {
        room.phase = 'countdown_2s';
        room.isBuzzed = false;
        room.currentBuzzer = null;
        room.winnerTime = null;
        io.to(roomId).emit('startTwoSecCountdown');
      }
    } else if (mode === 'buzz') {
      if (room.phase !== 'playing') return;

      const timeSec = Number(elapsedTime || 0);

      if (!room.isBuzzed) {
        room.isBuzzed = true;
        room.currentBuzzer = socket.id;
        room.winnerTime = timeSec;
        room.phase = 'buzzed';

        io.to(roomId).emit('buzzed', {
          winnerId: socket.id,
          winnerName: user.name,
          elapsedTime: timeSec.toFixed(2)
        });
        broadcastRoomState(roomId);
      } else if (socket.id !== room.currentBuzzer && room.winnerTime !== null) {
        const diff = timeSec - room.winnerTime;
        if (diff >= 0 && diff <= 1.0) {
          io.to(roomId).emit('nearMiss', {
            userName: user.name,
            elapsedTime: timeSec.toFixed(2),
            diff: diff.toFixed(2)
          });
        }
      }
    }
  });

  // 2秒カウントダウン終了 -> 再生開始（ボタン文字は「Answer」、上に「Now Playing」）
  socket.on('beginPlayback', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    room.phase = 'playing';
    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;
    io.to(roomId).emit('playSong');
    broadcastRoomState(roomId);
  });

  // 出題者による手動再生開始（必要な場合）
  socket.on('startPlay', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    room.phase = 'countdown_2s';
    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;
    io.to(roomId).emit('startTwoSecCountdown');
    broadcastRoomState(roomId);
  });

  // 自己判定 / 判定（正解:+1pt / 不正解:-1pt）
  socket.on('judge', ({ roomId, isCorrect }) => {
    const room = rooms[roomId];
    if (!room) return;

    const targetUser = room.currentBuzzer ? room.users[room.currentBuzzer] : room.users[socket.id];
    if (targetUser) {
      if (isCorrect) {
        targetUser.score += 1;
        targetUser.correctCount += 1;
      } else {
        targetUser.score -= 1;
        targetUser.wrongCount += 1;
      }
    }

    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;
    room.phase = 'judged';
    resetReadyStates(room);

    io.to(roomId).emit('judged', {
      isCorrect,
      winnerName: targetUser ? targetUser.name : ''
    });

    broadcastRoomState(roomId);
  });

  // スルー（ポイント増減なしで解除）
  socket.on('throughBuzz', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    room.isBuzzed = false;
    room.currentBuzzer = null;
    room.winnerTime = null;
    room.phase = 'playing';

    io.to(roomId).emit('buzzCleared');
    broadcastRoomState(roomId);
  });

  // 切断処理
  socket.on('disconnect', () => {
    if (socket.roomId && rooms[socket.roomId]) {
      delete rooms[socket.roomId].users[socket.id];
      broadcastRoomState(socket.roomId);
    }
  });

  function resetReadyStates(room) {
    Object.values(room.users).forEach(u => {
      u.isReady = false;
    });
  }

  function broadcastRoomState(roomId) {
    const room = rooms[roomId];
    if (!room) return;
    io.to(roomId).emit('roomStateUpdate', {
      users: Object.values(room.users),
      currentIndex: room.currentIndex,
      totalTracks: room.totalTracks,
      isNoHostMode: room.isNoHostMode,
      phase: room.phase,
      currentBuzzer: room.currentBuzzer
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
