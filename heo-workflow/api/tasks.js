const express = require('express');
const router = express.Router();
const Task = require('../database/Task');
const Log = require('../database/Log');
const Notification = require('../database/Notification');
const User = require('../database/User');

router.get('/', async (req, res) => {
    try {
        let query;
        if (req.user.role === 'Admin') query = {};
        else query = { $or: [{ userId: req.user.id }, { assignedTo: req.user.email }] };

        const tasks = await Task.find(query).sort({ createdAt: -1 });
        res.json(tasks);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const { title, priority, description, deadline, assignedTo } = req.body;
        const assignedEmail = assignedTo || req.user.email;

        const newTask = await Task.create({
            userId: req.user.id,
            title,
            priority: priority || 'medium',
            status: 'todo',
            description: description || '',
            deadline: deadline || null,
            assignedTo: assignedEmail
        });

        if (assignedEmail && assignedEmail !== req.user.email) {
            const assignee = await User.findOne({ email: assignedEmail });
            if (assignee) {
                await Notification.create({
                    userId: assignee._id,
                    message: `New task assigned: "${title}" by ${req.user.name}`,
                    type: 'assignment'
                });
            }
        }

        await Log.create({ userId: req.user.id, action: `Created task: ${title}` });
        res.status(201).json(newTask);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const task = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!task) return res.status(404).json({ message: 'Task not found' });

        await Log.create({ userId: req.user.id, action: `Updated task: ${task.title}` });
        res.json(task);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const task = await Task.findByIdAndDelete(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });

        await Log.create({ userId: req.user.id, action: `Deleted task: ${task.title}` });
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
