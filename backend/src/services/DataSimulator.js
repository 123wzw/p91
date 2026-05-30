const DeviceMetric = require('../models/DeviceMetric');
const Device = require('../models/Device');

class DataSimulator {
  constructor(interval = 1000) {
    this.interval = interval;
    this.timer = null;
    this.deviceConfigs = {};
  }

  async initialize() {
    const devices = await Device.getAll();
    devices.forEach(device => {
      this.deviceConfigs[device.id] = {
        baseSpeed: this.getBaseSpeedByType(device.type),
        baseTemp: this.getBaseTempByType(device.type),
        baseVibration: this.getBaseVibrationByType(device.type),
        speedVariation: 50,
        tempVariation: 5,
        vibrationVariation: 0.5,
        anomalyChance: 0.02
      };
    });
  }

  getBaseSpeedByType(type) {
    const speeds = {
      cnc: 3000,
      robot: 120,
      conveyor: 2,
      compressor: 1500,
      welding: 60,
      inspection: 30
    };
    return speeds[type] || 1000;
  }

  getBaseTempByType(type) {
    const temps = {
      cnc: 45,
      robot: 38,
      conveyor: 30,
      compressor: 60,
      welding: 80,
      inspection: 28
    };
    return temps[type] || 35;
  }

  getBaseVibrationByType(type) {
    const vibrations = {
      cnc: 2.5,
      robot: 1.2,
      conveyor: 0.8,
      compressor: 4.0,
      welding: 1.5,
      inspection: 0.3
    };
    return vibrations[type] || 1.0;
  }

  generateMetrics(deviceId, deviceStatus) {
    const config = this.deviceConfigs[deviceId];
    if (!config) return null;

    const isAnomaly = Math.random() < config.anomalyChance;
    const multiplier = isAnomaly ? 1.5 + Math.random() * 0.5 : 1;

    let status = deviceStatus;
    if (isAnomaly && Math.random() < 0.3) {
      status = 'warning';
    }

    return {
      speed: Math.round((config.baseSpeed + (Math.random() - 0.5) * config.speedVariation * 2) * multiplier),
      temperature: Math.round((config.baseTemp + (Math.random() - 0.5) * config.tempVariation * 2) * multiplier * 10) / 10,
      vibration: Math.round((config.baseVibration + (Math.random() - 0.5) * config.vibrationVariation * 2) * multiplier * 100) / 100,
      status: status
    };
  }

  async simulate() {
    try {
      const devices = await Device.getAll();
      const metricsPromises = devices.map(async (device) => {
        const metrics = this.generateMetrics(device.id, device.status);
        if (metrics) {
          await DeviceMetric.insert(device.id, metrics);
          return {
            deviceId: device.id,
            deviceName: device.name,
            deviceType: device.type,
            position: { x: device.position_x, y: device.position_y, z: device.position_z },
            ...metrics,
            timestamp: new Date().toISOString()
          };
        }
        return null;
      });

      const results = await Promise.all(metricsPromises);
      return results.filter(r => r !== null);
    } catch (error) {
      console.error('Simulation error:', error);
      return [];
    }
  }

  start(callback) {
    if (this.timer) return;
    
    this.timer = setInterval(async () => {
      const data = await this.simulate();
      if (callback && data.length > 0) {
        callback(data);
      }
    }, this.interval);
    
    console.log(`Data simulator started with ${this.interval}ms interval`);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log('Data simulator stopped');
    }
  }
}

module.exports = DataSimulator;
