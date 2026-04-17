import mongoose from 'mongoose';

export default async function connectDB() {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/loopify_live';

    try {
        await mongoose.connect(uri);
        console.log('✅ MongoDB connected —', mongoose.connection.host);
    } catch (err) {
        console.error('❌ MongoDB connection failed:', err.message);
        process.exit(1);
    }

    mongoose.connection.on('error', (err) => {
        console.error('MongoDB error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
        console.warn('⚠️  MongoDB disconnected');
    });
}
