import mongoose from 'mongoose';

const regionSchema = new mongoose.Schema({
    startTime: { type: Number, default: 0 },
    duration: { type: Number, default: 30 },
    fadeIn: { type: Number, default: 0 },
    fadeOut: { type: Number, default: 0 }
}, { _id: false });

const trackSchema = new mongoose.Schema({
    name: { type: String, required: true },
    volume: { type: Number, default: 0.8 },
    pan: { type: Number, default: 0 },
    muted: { type: Boolean, default: false },
    solo: { type: Boolean, default: false },
    color: { type: String, default: '#8B5CF6' },
    fadeIn: { type: Number, default: 0 },
    fadeOut: { type: Number, default: 0 },
    isStem: { type: Boolean, default: false },
    stemType: { type: String, default: null },
    regions: [regionSchema]
}, { _id: false });

const savedProjectSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    projectName: {
        type: String,
        required: [true, 'Project name is required'],
        trim: true,
        maxlength: 200,
        default: 'Untitled Project'
    },
    tracks: [trackSchema]
}, {
    timestamps: true
});

savedProjectSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model('SavedProject', savedProjectSchema);
