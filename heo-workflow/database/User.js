const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['Admin', 'Manager', 'Member'], default: 'Member' },
    avatar: { type: String, default: 'https://ui-avatars.com/api/?name=User' },
    status: { type: String, enum: ['online', 'offline'], default: 'offline' },
    assignedProjects: { type: [String], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
