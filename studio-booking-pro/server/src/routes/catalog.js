// Categories and amenities (small lookup collections)
const router = require('express').Router();
const { z } = require('zod');
const { Category, Amenity, Studio } = require('../models');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { ApiError } = require('../utils');

const nameSchema = z.object({ name: z.string().trim().min(2).max(60) });

router.get('/categories', async (req, res) => res.json(await Category.find().sort('name')));
router.post('/categories', authenticate, requireRole('admin'), validate(nameSchema), async (req, res) => {
  res.status(201).json(await Category.create({ name: req.body.name }));
});
router.delete('/categories/:id', authenticate, requireRole('admin'), async (req, res) => {
  if (await Studio.exists({ category: req.params.id })) throw new ApiError(409, 'Category is used by a studio');
  await Category.deleteOne({ _id: req.params.id });
  res.json({ message: 'Category deleted' });
});

router.get('/amenities', async (req, res) => res.json(await Amenity.find().sort('name')));
router.post('/amenities', authenticate, requireRole('admin'), validate(nameSchema), async (req, res) => {
  res.status(201).json(await Amenity.create({ name: req.body.name }));
});

module.exports = router;
