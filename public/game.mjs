import Player from './Player.mjs';
import Collectible from './Collectible.mjs';

const socket = io();
const canvas = document.getElementById('game-window');
const context = canvas.getContext('2d');

let player = null;
let players = {};
let collectibles = [];

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 480;
const MOVE_SPEED = 5;

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

function getRandomSpawn() {
  return {
    x: Math.floor(Math.random() * (CANVAS_WIDTH - 40)) + 20,
    y: Math.floor(Math.random() * (CANVAS_HEIGHT - 40)) + 20
  };
}

socket.on('connect', () => {
  console.log('Connected to server');
  const spawn = getRandomSpawn();
  
  player = new Player({
    id: socket.id,
    x: spawn.x,
    y: spawn.y,
    score: 0
  });
  
  socket.emit('new-player', { x: spawn.x, y: spawn.y });
});

socket.on('current-players', (serverPlayers) => {
  Object.keys(serverPlayers).forEach(id => {
    if (id !== socket.id) {
      players[id] = new Player(serverPlayers[id]);
    }
  });
});

socket.on('current-collectibles', (serverCollectibles) => {
  collectibles = serverCollectibles.map(item => new Collectible(item));
});

socket.on('new-player', (playerData) => {
  players[playerData.id] = new Player(playerData);
});

socket.on('player-moved', (data) => {
  if (players[data.id]) {
    players[data.id].x = data.x;
    players[data.id].y = data.y;
  }
});

socket.on('player-disconnected', (playerId) => {
  delete players[playerId];
});

socket.on('score-update', (data) => {
  if (data.id === socket.id && player) {
    player.score = data.score;
  } else if (players[data.id]) {
    players[data.id].score = data.score;
  }
});

socket.on('new-collectible', (collectibleData) => {
  collectibles.push(new Collectible(collectibleData));
});

const keys = {};
document.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
});

document.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

function gameLoop() {
  if (!player) return;
  
  let moved = false;
  
  if (keys['w'] || keys['arrowup']) {
    player.movePlayer('up', MOVE_SPEED);
    moved = true;
  }
  if (keys['s'] || keys['arrowdown']) {
    player.movePlayer('down', MOVE_SPEED);
    moved = true;
  }
  if (keys['a'] || keys['arrowleft']) {
    player.movePlayer('left', MOVE_SPEED);
    moved = true;
  }
  if (keys['d'] || keys['arrowright']) {
    player.movePlayer('right', MOVE_SPEED);
    moved = true;
  }
  
  if (player.x < 0) player.x = 0;
  if (player.x > CANVAS_WIDTH - 20) player.x = CANVAS_WIDTH - 20;
  if (player.y < 0) player.y = 0;
  if (player.y > CANVAS_HEIGHT - 20) player.y = CANVAS_HEIGHT - 20;
  
  if (moved) {
    socket.emit('player-movement', { x: player.x, y: player.y });
  }
  
  collectibles.forEach((collectible, index) => {
    if (player.collision(collectible)) {
      collectibles.splice(index, 1);
      socket.emit('collectible-pickup', collectible);
    }
  });
  
  render();
}

function render() {
  context.fillStyle = '#2a2a2a';
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  
  context.fillStyle = '#ffff00';
  collectibles.forEach(collectible => {
    context.beginPath();
    context.arc(collectible.x, collectible.y, 8, 0, Math.PI * 2);
    context.fill();
  });
  
  context.fillStyle = '#ff6666';
  Object.values(players).forEach(otherPlayer => {
    context.fillRect(otherPlayer.x, otherPlayer.y, 20, 20);
  });
  
  if (player) {
    context.fillStyle = '#66ff66';
    context.fillRect(player.x, player.y, 20, 20);
  }
  
  drawUI();
}

function drawUI() {
  if (!player) return;
  
  context.fillStyle = '#ffffff';
  context.font = '16px Arial';
  context.fillText(`Score: ${player.score}`, 10, 30);
  
  const allPlayers = [player, ...Object.values(players)];
  const rank = player.calculateRank(allPlayers);
  context.fillText(rank, 10, 55);
  
  context.font = '12px Arial';
  context.fillText('Controls: WASD or Arrow Keys', 10, CANVAS_HEIGHT - 10);
}

setInterval(gameLoop, 1000 / 60);