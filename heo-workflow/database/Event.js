const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, default: '' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    assignedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    color: { type: String, default: '#3788d8' },
}, { timestamps: true });

module.exports = mongoose.model('Event', eventSchema);
