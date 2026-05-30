const http = require('http');

class FaultAnalysisClient {
  constructor() {
    this.serviceUrl = process.env.FAULT_ANALYSIS_URL || 'http://fault-analysis:8000';
    this.cache = new Map();
    this.cacheTimeout = 5000;
  }

  async analyzeDevice(deviceData) {
    const cacheKey = `device_${deviceData.device_id}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }

    try {
      const result = await this.makeRequest('/analyze', deviceData);
      
      this.cache.set(cacheKey, {
        data: result,
        timestamp: Date.now()
      });
      
      return result;
    } catch (error) {
      console.error('Fault analysis request failed:', error.message);
      return this.generateFallbackAnalysis(deviceData);
    }
  }

  async batchAnalyze(devicesData) {
    try {
      return await this.makeRequest('/batch-analyze', devicesData);
    } catch (error) {
      console.error('Batch fault analysis failed:', error.message);
      return {
        results: devicesData.map(d => this.generateFallbackAnalysis(d)),
        count: devicesData.length
      };
    }
  }

  async getThresholds(deviceType) {
    try {
      return await this.makeRequest(`/thresholds/${deviceType}`, null, 'GET');
    } catch (error) {
      console.error('Get thresholds failed:', error.message);
      return this.getDefaultThresholds(deviceType);
    }
  }

  makeRequest(endpoint, data, method = 'POST') {
    return new Promise((resolve, reject) => {
      const url = new URL(this.serviceUrl + endpoint);
      
      const options = {
        hostname: url.hostname,
        port: url.port || 80,
        path: url.pathname,
        method: method,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      const req = http.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(JSON.parse(body));
            } else {
              reject(new Error(`HTTP ${res.statusCode}: ${body}`));
            }
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on('error', reject);
      
      if (data && method !== 'GET') {
        req.write(JSON.stringify(data));
      }
      
      req.end();
    });
  }

  generateFallbackAnalysis(deviceData) {
    const defaults = {
      cnc: { speed: 3500, temp: 55, vib: 3.5 },
      robot: { speed: 150, temp: 45, vib: 2.0 },
      conveyor: { speed: 5, temp: 40, vib: 1.5 },
      compressor: { speed: 1800, temp: 75, vib: 5.0 },
      welding: { speed: 80, temp: 95, vib: 2.5 },
      inspection: { speed: 45, temp: 35, vib: 0.6 }
    };

    const d = defaults[deviceData.device_type] || defaults.cnc;
    const faults = [];
    const abnormal = [];
    
    if (deviceData.speed > d.speed * 1.1) {
      faults.push('speed_fluctuation');
      abnormal.push({ metric: 'speed', value: deviceData.speed, threshold: d.speed, level: 'warning' });
    }
    if (deviceData.temperature > d.temp) {
      faults.push('high_temperature');
      abnormal.push({ metric: 'temperature', value: deviceData.temperature, threshold: d.temp, level: 'warning' });
    }
    if (deviceData.vibration > d.vib) {
      faults.push('high_vibration');
      abnormal.push({ metric: 'vibration', value: deviceData.vibration, threshold: d.vib, level: 'warning' });
    }

    return {
      device_id: deviceData.device_id,
      device_name: deviceData.device_name,
      device_type: deviceData.device_type,
      has_fault: faults.length > 0,
      fault_level: faults.length >= 2 ? 'critical' : (faults.length > 0 ? 'warning' : 'normal'),
      fault_types: faults,
      abnormal_metrics: abnormal,
      analysis: {
        causes: faults.length > 0 ? ['检测到指标异常，建议详细检查'] : [],
        suggestions: faults.length > 0 ? ['联系维修人员进行进一步诊断'] : [],
        severity: faults.length >= 2 ? 'critical' : 'warning',
        estimated_downtime: faults.length > 0 ? '1-2小时' : '0小时',
        overall_health_score: 100 - abnormal.length * 20
      },
      timestamp: new Date().toISOString()
    };
  }

  getDefaultThresholds(deviceType) {
    const defaults = {
      cnc: { speed: { warning: 3500, critical: 4000 }, temperature: { warning: 55, critical: 70 }, vibration: { warning: 3.5, critical: 5.0 } },
      robot: { speed: { warning: 150, critical: 180 }, temperature: { warning: 45, critical: 55 }, vibration: { warning: 2.0, critical: 3.0 } },
      conveyor: { speed: { warning: 5, critical: 8 }, temperature: { warning: 40, critical: 50 }, vibration: { warning: 1.5, critical: 2.5 } },
      compressor: { speed: { warning: 1800, critical: 2200 }, temperature: { warning: 75, critical: 90 }, vibration: { warning: 5.0, critical: 7.0 } },
      welding: { speed: { warning: 80, critical: 100 }, temperature: { warning: 95, critical: 110 }, vibration: { warning: 2.5, critical: 4.0 } },
      inspection: { speed: { warning: 45, critical: 60 }, temperature: { warning: 35, critical: 45 }, vibration: { warning: 0.6, critical: 1.0 } }
    };
    return defaults[deviceType] || defaults.cnc;
  }
}

module.exports = FaultAnalysisClient;
