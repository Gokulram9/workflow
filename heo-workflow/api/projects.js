const express = require('express');
const router = express.Router();
const Project = require('../database/Project');
const Log = require('../database/Log');

router.get('/', async (req, res) => {
    try {
        let query;
        if (req.user.role === 'Admin') query = {};
        else query = { $or: [{ userId: req.user.id }, { members: req.user.email }] };

        const projects = await Project.find(query).sort({ createdAt: -1 });
        res.json(projects);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const { name, description, members } = req.body;
        const newProject = await Project.create({
            userId: req.user.id,
            name,
            description,
            members
        });

        await Log.create({ userId: req.user.id, action: `Created project: ${name}` });
        res.status(201).json(newProject);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
