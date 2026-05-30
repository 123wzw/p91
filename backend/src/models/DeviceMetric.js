const { pool } = require('../config/db');

class DeviceMetric {
  static async insert(deviceId, metrics) {
    const result = await pool.query(
      `INSERT INTO device_metrics (time, device_id, speed, temperature, vibration, status)
       VALUES (NOW(), $1, $2, $3, $4, $5) RETURNING *`,
      [deviceId, metrics.speed, metrics.temperature, metrics.vibration, metrics.status]
    );
    return result.rows[0];
  }

  static async getLatest(deviceId) {
    const result = await pool.query(
      `SELECT * FROM device_metrics WHERE device_id = $1 ORDER BY time DESC LIMIT 1`,
      [deviceId]
    );
    return result.rows[0];
  }

  static async getByTimeRange(deviceId, startTime, endTime) {
    const result = await pool.query(
      `SELECT * FROM device_metrics 
       WHERE device_id = $1 AND time >= $2 AND time <= $3 
       ORDER BY time ASC`,
      [deviceId, startTime, endTime]
    );
    return result.rows;
  }

  static async getSnapshotAtTime(targetTime) {
    const result = await pool.query(
      `SELECT DISTINCT ON (device_id) dm.*, d.name, d.type, d.position_x, d.position_y, d.position_z
       FROM device_metrics dm
       JOIN devices d ON dm.device_id = d.id
       WHERE dm.time <= $1
       ORDER BY device_id, time DESC`,
      [targetTime]
    );
    return result.rows;
  }

  static async getAggregatedMetrics(deviceId, startTime, endTime, bucket = '5m') {
    const result = await pool.query(
      `SELECT 
        time_bucket($4::interval, time) as bucket,
        AVG(speed) as avg_speed,
        MAX(speed) as max_speed,
        MIN(speed) as min_speed,
        AVG(temperature) as avg_temperature,
        MAX(temperature) as max_temperature,
        AVG(vibration) as avg_vibration,
        MAX(vibration) as max_vibration
       FROM device_metrics 
       WHERE device_id = $1 AND time >= $2 AND time <= $3
       GROUP BY bucket
       ORDER BY bucket ASC`,
      [deviceId, startTime, endTime, bucket]
    );
    return result.rows;
  }
}

module.exports = DeviceMetric;
