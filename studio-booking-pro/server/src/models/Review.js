const { Schema, model } = require('mongoose');

const reviewSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  studio: { type: Schema.Types.ObjectId, ref: 'Studio', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true });

reviewSchema.index({ user: 1, studio: 1 }, { unique: true });   // one review per user per studio
reviewSchema.index({ studio: 1, createdAt: -1 });

// Keep the studio's average rating up to date
reviewSchema.statics.refreshStudioRating = async function (studioId) {
  const Studio = require('./Studio');
  const [agg] = await this.aggregate([
    { $match: { studio: studioId } },
    { $group: { _id: '$studio', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Studio.updateOne({ _id: studioId }, { ratingAvg: agg ? Math.round(agg.avg * 10) / 10 : 0, ratingCount: agg ? agg.count : 0 });
};
module.exports = model('Review', reviewSchema);
