require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.SECRET_KEY || 'super-secret-key';
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
    console.error('❌ MONGO_URI is not defined in .env file');
    process.exit(1);
}

// ─── MongoDB Connection ────────────────────────────────────────────────────────
mongoose.connect(MONGO_URI)
    .then(() => console.log('✅ Connected to MongoDB Atlas'))
    .catch(err => {
        console.error('❌ MongoDB connection error:', err.message);
        process.exit(1);
    });

// ─── Schemas & Models ─────────────────────────────────────────────────────────
const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    status: { type: String, enum: ['online', 'offline'], default: 'offline' },
    avatar: { type: String, default: '' }
}, { timestamps: true });

const taskSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    title: { type: String, required: true },
    priority: { type: String, default: 'medium' },
    status: { type: String, default: 'todo' },
    description: { type: String, default: '' },
    deadline: { type: Date, default: null },
    assignedTo: { type: String, default: '' },
    comments: [{
        user: String,
        text: String,
        createdAt: { type: Date, default: Date.now }
    }]
}, { timestamps: true });

const projectSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    members: [{ type: String }],
    status: { type: String, enum: ['active', 'testing', 'completed'], default: 'active' }
}, { timestamps: true });

const notificationSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    type: { type: String, default: 'info' }
}, { timestamps: true });
const Notification = mongoose.model('Notification', notificationSchema);


const logSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
});
 
const eventSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    description: { type: String, default: '' },
    color: { type: String, default: '#3b82f6' }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Task = mongoose.model('Task', taskSchema);
const Project = mongoose.model('Project', projectSchema);
const Log = mongoose.model('Log', logSchema);
const CalendarEvent = mongoose.model('CalendarEvent', eventSchema);

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname)));

// ─── Auth Middleware ───────────────────────────────────────────────────────────
const authenticate = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(403).json({ message: 'No token provided' });

    jwt.verify(token.split(' ')[1], SECRET_KEY, (err, decoded) => {
        if (err) return res.status(401).json({ message: 'Unauthorized' });
        req.user = decoded;
        next();
    });
};

// ─── AUTH ROUTES ──────────────────────────────────────────────────────────────

// Register
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const existing = await User.findOne({ email });
        if (existing) return res.status(400).json({ message: 'User already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const count = await User.countDocuments();
        const role = count === 0 ? 'admin' : 'user';
        await User.create({ name, email, password: hashedPassword, role });

        res.status(201).json({ message: 'User registered successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Login
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        user.status = 'online';
        await user.save();

        const token = jwt.sign(
            { id: user._id, email: user.email, name: user.name, role: user.role },
            SECRET_KEY,
            { expiresIn: '1h' }
        );

        res.json({ token, user: { name: user.name, email: user.email, role: user.role } });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── TASK ROUTES ──────────────────────────────────────────────────────────────

// Get all tasks
app.get('/api/tasks', authenticate, async (req, res) => {
    try {
        let query;
        // Admin sees all tasks; regular users only see tasks assigned to their email or created by them
        if (req.user.role === 'admin') query = {};
        else query = { $or: [{ userId: req.user.id }, { assignedTo: req.user.email }] };

        const tasks = await Task.find(query).sort({ createdAt: -1 });
        res.json(tasks);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Create a task
app.post('/api/tasks', authenticate, async (req, res) => {
    try {
        const { title, priority, description, deadline, assignedTo, status, projectId } = req.body;
 
        // assignedTo must be a valid user email; default to the creator's email
        const assignedEmail = assignedTo || req.user.email;
 
        const newTask = await Task.create({
            userId: req.user.id,
            projectId: projectId || null,
            title,
            priority: priority || 'medium',
            status: status || 'todo',
            description: description || '',
            deadline: deadline || null,
            assignedTo: assignedEmail,
            comments: []
        });

        // Notify the assigned user if they are not the creator
        if (assignedEmail && assignedEmail !== req.user.email) {
            const assignedUser = await User.findOne({ email: assignedEmail });
            if (assignedUser) {
                await Notification.create({
                    userId: assignedUser._id,
                    message: `You were assigned a new task: "${title}" by ${req.user.name}`,
                    type: 'assignment'
                });
            }
        }

        await Log.create({ userId: req.user.id, action: `Created task: ${title} → assigned to ${assignedEmail}` });

        res.status(201).json(newTask);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Update a task
app.put('/api/tasks/:id', authenticate, async (req, res) => {
    try {
        const { status, title, description, priority, deadline } = req.body;

        let query;
        if (req.user.role === 'admin') {
            query = { _id: req.params.id };
        } else {
            query = { _id: req.params.id, $or: [{ userId: req.user.id }, { assignedTo: req.user.email }] };
        }
        const task = await Task.findOne(query);
        if (!task) return res.status(404).json({ error: 'Task not found' });

        const oldStatus = task.status;

        if (status !== undefined) task.status = status;
        if (title !== undefined) task.title = title;
        if (description !== undefined) task.description = description;
        if (priority !== undefined) task.priority = priority;
        if (deadline !== undefined) task.deadline = deadline;

        if (req.body.comment) {
            task.comments.push({ user: req.user.name, text: req.body.comment });

            // Notify assignee (by email) if someone else commented
            const assignedUser = await User.findOne({ email: task.assignedTo });
            if (assignedUser && assignedUser._id.toString() !== req.user.id) {
                await Notification.create({
                    userId: assignedUser._id,
                    message: `${req.user.name} commented on your task: ${task.title}`,
                    type: 'comment'
                });
            }
        }

        await task.save();

        if (status && status !== oldStatus) {
            await Log.create({
                userId: req.user.id,
                action: `Moved task "${task.title}" from ${oldStatus} to ${status}`
            });
        }

        res.json(task);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Delete a task
app.delete('/api/tasks/:id', authenticate, async (req, res) => {
    try {
        let query = { _id: req.params.id };
        if (req.user.role !== 'admin') query.userId = req.user.id;

        const task = await Task.findOneAndDelete(query);
        if (!task) return res.status(404).json({ error: 'Task not found' });

        await Log.create({ userId: req.user.id, action: `Deleted task: ${task.title}` });

        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── ACTIVITY LOGS ────────────────────────────────────────────────────────────

app.get('/api/logs', authenticate, async (req, res) => {
    try {
        const logs = await Log.find({ userId: req.user.id })
            .sort({ timestamp: -1 })
            .limit(50);
        res.json(logs);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── PROJECT ROUTES ───────────────────────────────────────────────────────────

// Get all projects
app.get('/api/projects', authenticate, async (req, res) => {
    try {
        let query;
        // Admin sees all projects; regular users see projects they created or are a member of (by email)
        if (req.user.role === 'admin') query = {};
        else query = { $or: [{ userId: req.user.id }, { members: req.user.email }] };

        const projects = await Project.find(query).sort({ createdAt: -1 });
        res.json(projects);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Create a project
app.post('/api/projects', authenticate, async (req, res) => {
    try {
        const { name, description, members } = req.body;

        // members should be an array of email addresses
        const memberEmails = (members || []).filter(e => e && e !== req.user.email);

        const newProject = await Project.create({
            userId: req.user.id,
            name,
            description: description || '',
            members: memberEmails
        });

        // Notify every added member
        for (const email of memberEmails) {
            const memberUser = await User.findOne({ email });
            if (memberUser) {
                await Notification.create({
                    userId: memberUser._id,
                    message: `You were added to project "${name}" by ${req.user.name}`,
                    type: 'assignment'
                });
            }
        }

        await Log.create({ userId: req.user.id, action: `Created workflow: ${name} → members: ${memberEmails.join(', ') || 'none'}` });

        res.status(201).json(newProject);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Update a project
app.put('/api/projects/:id', authenticate, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

        const { status } = req.body;
        const project = await Project.findById(req.params.id);
        if (!project) return res.status(404).json({ error: 'Project not found' });

        if (status) project.status = status;

        await project.save();

        if (status === 'completed') {
            await Log.create({ userId: req.user.id, action: `Marked workflow completed: ${project.name}` });
        }

        res.json(project);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Delete a project
app.delete('/api/projects/:id', authenticate, async (req, res) => {
    try {
        let query = { _id: req.params.id };
        if (req.user.role !== 'admin') query.userId = req.user.id;

        const project = await Project.findOneAndDelete(query);
        if (!project) return res.status(404).json({ error: 'Project not found' });

        await Log.create({ userId: req.user.id, action: `Deleted workflow: ${project.name}` });

        res.json({ message: 'Project deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── USER / SETTINGS ROUTES ───────────────────────────────────────────────────

app.put('/api/user/profile', authenticate, async (req, res) => {
    try {
        const { name, password } = req.body;

        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (name) user.name = name;
        if (password) user.password = await bcrypt.hash(password, 10);

        await user.save();

        res.json({
            message: 'Profile updated successfully',
            user: { name: user.name, email: user.email }
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});


// Get all users for assignment
app.get('/api/users', authenticate, async (req, res) => {
    try {
        const users = await User.find({}, 'name email role');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Notifications
app.get('/api/notifications', authenticate, async (req, res) => {
    try {
        const notifs = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json(notifs);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.put('/api/notifications/:id/read', authenticate, async (req, res) => {
    try {
        await Notification.findByIdAndUpdate(req.params.id, { read: true });
        res.json({ message: 'Marked read' });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── CALENDAR ROUTES ────────────────────────────────────────────────────────

app.get('/api/calendar', authenticate, async (req, res) => {
    try {
        const events = await CalendarEvent.find({ userId: req.user.id });
        res.json(events);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.post('/api/calendar', authenticate, async (req, res) => {
    try {
        const { title, startDate, endDate, description, color } = req.body;
        const newEvent = await CalendarEvent.create({
            userId: req.user.id,
            title,
            startDate,
            endDate,
            description,
            color
        });
        await Log.create({ userId: req.user.id, action: `Scheduled event: ${title}` });
        res.status(201).json(newEvent);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.put('/api/calendar/:id', authenticate, async (req, res) => {
    try {
        const { title, startDate, endDate, description, color } = req.body;
        const event = await CalendarEvent.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.id },
            { title, startDate, endDate, description, color },
            { new: true }
        );
        if (!event) return res.status(404).json({ message: 'Event not found' });
        res.json(event);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.delete('/api/calendar/:id', authenticate, async (req, res) => {
    try {
        const event = await CalendarEvent.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!event) return res.status(404).json({ message: 'Event not found' });
        await Log.create({ userId: req.user.id, action: `Cancelled event: ${event.title}` });
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── TEAM ROUTES ────────────────────────────────────────────────────────────

app.get('/api/team/users', authenticate, async (req, res) => {
    try {
        const users = await User.find({}, 'name email role status avatar');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.post('/api/team/users', authenticate, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });
        const { name, email, password, role, avatar } = req.body;
        const existing = await User.findOne({ email });
        if (existing) return res.status(400).json({ message: 'User already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await User.create({ name, email, password: hashedPassword, role, avatar });
        res.status(201).json(newUser);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.get('/api/team/users/:id', authenticate, async (req, res) => {
    try {
        const user = await User.findById(req.params.id, 'name email role status avatar');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.put('/api/team/users/:id', authenticate, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });
        const { name, email, password, role, avatar } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (name) user.name = name;
        if (email) user.email = email;
        if (role) user.role = role;
        if (avatar) user.avatar = avatar;
        if (password) user.password = await bcrypt.hash(password, 10);

        await user.save();
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

app.delete('/api/team/users/:id', authenticate, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });
        await User.findByIdAndDelete(req.params.id);
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
