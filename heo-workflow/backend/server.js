require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" }
});

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// MongoDB Connection
mongoose.connect(MONGO_URI)
    .then(() => console.log('✅ Connected to MongoDB Atlas'))
    .catch(err => console.error('❌ MongoDB error:', err));

// Socket.io Real-time logic
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    socket.on('join_room', (roomId) => {
        socket.join(roomId);
    });

    socket.on('send_notification', (data) => {
        io.to(data.userId).emit('new_notification', data);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
});

// Pass io to routes if needed
app.set('socketio', io);

// Import Middleware
const { authenticate } = require('../api/middleware');

// Routes
app.use('/api/auth', require('../api/auth'));
app.use('/api/calendar', authenticate, require('../api/calendar'));
app.use('/api/team', authenticate, require('../api/team'));

// (Optional) Include legacy task/project routes or migrate them
// For now, I'll assume they are migrated to the same structure or I'll add them here
const taskRouter = require('../api/tasks'); // Need to create this
const projectRouter = require('../api/projects'); // Need to create this

app.use('/api/tasks', authenticate, taskRouter);
app.use('/api/projects', authenticate, projectRouter);

// Base Route
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dashboard.html'));
});

server.listen(PORT, () => {
    console.log(`🚀 HEO Platform running on http://localhost:${PORT}`);
});
