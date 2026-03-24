const express = require('express');
const router = express.Router();
const Event = require('../database/Event');
const Log = require('../database/Log');

// Get all events
router.get('/', async (req, res) => {
    try {
        const events = await Event.find().populate('assignedUser', 'name email');
        res.json(events);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Create event
router.post('/', async (req, res) => {
    try {
        const { title, description, startDate, endDate, projectId, assignedUser, color } = req.body;
        const newEvent = await Event.create({
            title, description, startDate, endDate, projectId, assignedUser, color
        });
        
        await Log.create({ 
            userId: req.user.id, 
            action: `Created calendar event: ${title}` 
        });

        res.status(201).json(newEvent);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Update event
router.put('/:id', async (req, res) => {
    try {
        const event = await Event.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!event) return res.status(404).json({ message: 'Event not found' });

        await Log.create({ 
            userId: req.user.id, 
            action: `Updated calendar event: ${event.title}` 
        });

        res.json(event);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Delete event
router.delete('/:id', async (req, res) => {
    try {
        const event = await Event.findByIdAndDelete(req.params.id);
        if (!event) return res.status(404).json({ message: 'Event not found' });

        await Log.create({ 
            userId: req.user.id, 
            action: `Deleted calendar event: ${event.title}` 
        });

        res.status(204).send();
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
