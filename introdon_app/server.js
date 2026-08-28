const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e8 });

app.use(express.static('public'));

// ルームごとの状態管理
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
        users: {},      // { socketId: { name, score, isHost } }
        isBuzzed: false,
        currentBuzzer: null,
        playlist: [],
        currentIndex: 0
      };
    }

    // ユーザー情報の追加
    rooms[roomId].users[socket.id] = {
      name: userName,
      score: 0,
      isHost: isHost
    };

    updateRoomState(roomId);
  });

  // プレイリストのセットアップ（フォルダ読み込み）
  socket.on('loadPlaylist', ({ roomId, playlistName, files }) => {
    const room = rooms[roomId];
    if (!room) return;

    room.playlist = files; // [{ name, data }, ...]
    room.currentIndex = 0;
    room.isBuzzed = false;
    room.currentBuzzer = null;

    io.to(roomId).emit('playlistUpdated', {
      playlistName,
      totalTracks: files.length
    });
    
    // 最初の曲を準備
    loadCurrentTrack(roomId);
  });

  // シャッフル
  socket.on('shufflePlaylist', (roomId) => {
    const room = rooms[roomId];
    if (!room || room.playlist.length === 0) return;

    // フィッシャー–イェーツのシャッフル
    for (let i = room.playlist.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [room.playlist[i], room.playlist[j]] = [room.playlist[j], room.playlist[i]];
    }
    room.currentIndex = 0;
    loadCurrentTrack(roomId);
  });

  // 曲の出題（再生）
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

  // 正誤判定（ホストのみ）
  socket.on('judge', ({ roomId, isCorrect }) => {
    const room = rooms[roomId];
    if (!room || !room.currentBuzzer) return;

    const targetUser = room.users[room.currentBuzzer];
    if (targetUser) {
      if (isCorrect) {
        targetUser.score += 10; // 正解：+10pt
      } else {
        targetUser.score -= 5;  // 不正解：-5pt
      }
    }

    io.to(roomId).emit('judged', {
      isCorrect,
      winnerName: targetUser ? targetUser.name : '',
      currentTrackName: room.playlist[room.currentIndex]?.name || ''
    });

    updateRoomState(roomId);
  });

  // 次の曲へ
  socket.on('nextTrack', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;

    if (room.currentIndex < room.playlist.length - 1) {
      room.currentIndex++;
      loadCurrentTrack(roomId);
    } else {
      io.to(roomId).emit('systemMessage', '全曲終了しました！');
    }
  });

  // 切断処理
  socket.on('disconnect', () => {
    if (socket.roomId && rooms[socket.roomId]) {
      delete rooms[socket.roomId].users[socket.id];
      updateRoomState(socket.roomId);
    }
  });

  // 状態の一括更新通知
  function updateRoomState(roomId) {
    const room = rooms[roomId];
    if (!room) return;
    io.to(roomId).emit('roomStateUpdate', {
      users: Object.values(room.users),
      currentIndex: room.currentIndex,
      totalTracks: room.playlist.length
    });
  }

  // カレント曲の読み込み通知
  function loadCurrentTrack(roomId) {
    const room = rooms[roomId];
    if (!room || !room.playlist[room.currentIndex]) return;

    const track = room.playlist[room.currentIndex];
    room.isBuzzed = false;
    room.currentBuzzer = null;

    io.to(roomId).emit('trackLoaded', {
      trackIndex: room.currentIndex + 1,
      totalTracks: room.playlist.length,
      audioData: track.data,
      trackName: track.name
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));