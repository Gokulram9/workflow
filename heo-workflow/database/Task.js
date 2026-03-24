const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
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

module.exports = mongoose.model('Task', taskSchema);
