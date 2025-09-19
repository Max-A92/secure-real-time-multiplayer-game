require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const expect = require('chai');
const socket = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');

const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner.js');

const app = express();

app.use(helmet({
  noSniff: true,
  xssFilter: true,
  noCache: true,
  hidePoweredBy: false
}));

app.use((req, res, next) => {
  res.set('X-Powered-By', 'PHP 7.4.3');
  next();
});

app.use('/public', express.static(process.cwd() + '/public'));
app.use('/assets', express.static(process.cwd() + '/assets'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//For FCC testing purposes and enables user to connect from outside the hosting platform
app.use(cors({origin: '*'})); 

// Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  }); 

//For FCC testing purposes
fccTestingRoutes(app);
    
// 404 Not Found Middleware
app.use(function(req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

const portNum = process.env.PORT || 3000;

// Set up server and tests
const server = app.listen(portNum, () => {
  console.log(`Listening on port ${portNum}`);
  if (process.env.NODE_ENV==='test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (error) {
        console.log('Tests are not valid:');
        console.error(error);
      }
    }, 1500);
  }
});

const io = socket(server);

let players = {};
let collectibles = [];

io.on('connection', (socket) => {
  console.log(`Player ${socket.id} connected`);

  socket.on('new-player', (data) => {
    players[socket.id] = {
      id: socket.id,
      x: data.x || 200,
      y: data.y || 200, 
      score: 0
    };
    
    socket.emit('current-players', players);
    socket.emit('current-collectibles', collectibles);
    socket.broadcast.emit('new-player', players[socket.id]);
  });

  socket.on('player-movement', (data) => {
    if (players[socket.id]) {
      players[socket.id].x = data.x;
      players[socket.id].y = data.y;
      
      socket.broadcast.emit('player-moved', {
        id: socket.id,
        x: data.x,
        y: data.y
      });
    }
  });

  socket.on('disconnect', () => {
    console.log(`Player ${socket.id} disconnected`);
    delete players[socket.id];
    io.emit('player-disconnected', socket.id);
  });

  socket.on('collectible-pickup', (data) => {
    if (players[socket.id]) {
      players[socket.id].score += data.value;
      
      collectibles = collectibles.filter(item => item.id !== data.id);
      
      const newCollectible = {
        id: Date.now(),
        x: Math.floor(Math.random() * 480) + 10,
        y: Math.floor(Math.random() * 480) + 10,
        value: Math.floor(Math.random() * 10) + 1
      };
      
      collectibles.push(newCollectible);
      
      io.emit('score-update', { 
        id: socket.id, 
        score: players[socket.id].score 
      });
      io.emit('new-collectible', newCollectible);
    }
  });
});

for (let i = 0; i < 5; i++) {
  collectibles.push({
    id: Date.now() + i,
    x: Math.floor(Math.random() * 480) + 10,
    y: Math.floor(Math.random() * 480) + 10,
    value: Math.floor(Math.random() * 10) + 1
  });
}

module.exports = app; // For testing