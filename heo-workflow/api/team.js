const express = require('express');
const router = express.Router();
const User = require('../database/User');
const Team = require('../database/Team');
const Log = require('../database/Log');
const bcrypt = require('bcryptjs');

// Get all users
router.get('/users', async (req, res) => {
    try {
        const users = await User.find({}, '-password');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Add new user (Admin only)
router.post('/users', async (req, res) => {
    try {
        const { name, email, role, avatar, password } = req.body;
        const exists = await User.findOne({ email });
        if (exists) return res.status(400).json({ message: 'User already exists' });

        const hashedPassword = await bcrypt.hash(password || 'Heo123!', 10);
        const user = await User.create({
            name, email, role, avatar, password: hashedPassword, status: 'offline'
        });

        await Log.create({ 
            userId: req.user.id, 
            action: `Added new team member: ${name}` 
        });

        res.status(201).json(user);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Update user (role, status, email, etc)
router.put('/users/:id', async (req, res) => {
    try {
        const { role, name, status, email, avatar } = req.body;
        const user = await User.findByIdAndUpdate(req.params.id, 
            { role, name, status, email, avatar }, 
            { new: true }
        );
        if (!user) return res.status(404).json({ message: 'User not found' });

        await Log.create({ 
            userId: req.user.id, 
            action: `Updated team member details: ${user.name}` 
        });

        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Delete user
router.delete('/users/:id', async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        await Log.create({ 
            userId: req.user.id, 
            action: `Removed user: ${user.name}` 
        });

        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Teams CRUD
router.get('/teams', async (req, res) => {
    try {
        const teams = await Team.find().populate('members', 'name email avatar status');
        res.json(teams);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

router.post('/teams', async (req, res) => {
    try {
        const { name, members } = req.body;
        const team = await Team.create({ name, members });
        
        await Log.create({ 
            userId: req.user.id, 
            action: `Created team: ${name}` 
        });

        res.status(201).json(team);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
