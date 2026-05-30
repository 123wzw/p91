const express = require('express');
const router = express.Router();
const Device = require('../models/Device');
const DeviceMetric = require('../models/DeviceMetric');

router.get('/', async (req, res) => {
  try {
    const devices = await Device.getAll();
    res.json(devices);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const device = await Device.getById(req.params.id);
    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }
    res.json(device);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/metrics/latest', async (req, res) => {
  try {
    const metrics = await DeviceMetric.getLatest(req.params.id);
    res.json(metrics || {});
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/metrics/range', async (req, res) => {
  try {
    const { startTime, endTime, bucket } = req.query;
    if (!startTime || !endTime) {
      return res.status(400).json({ error: 'startTime and endTime are required' });
    }
    
    let metrics;
    if (bucket) {
      metrics = await DeviceMetric.getAggregatedMetrics(req.params.id, startTime, endTime, bucket);
    } else {
      metrics = await DeviceMetric.getByTimeRange(req.params.id, startTime, endTime);
    }
    res.json(metrics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const device = await Device.updateStatus(req.params.id, status);
    res.json(device);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
