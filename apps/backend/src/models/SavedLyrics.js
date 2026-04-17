import mongoose from 'mongoose';

const savedLyricsSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true,
        maxlength: 200,
        default: 'Untitled'
    },
    lyrics: {
        type: String,
        required: [true, 'Lyrics content is required']
    },
    scrollSpeed: {
        type: Number,
        default: 1,
        min: 0.25,
        max: 5
    },
    fontSize: {
        type: Number,
        default: 20,
        min: 12,
        max: 48
    }
}, {
    timestamps: true
});

// Index for fast lookup by user, sorted by most recent
savedLyricsSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model('SavedLyrics', savedLyricsSchema);
