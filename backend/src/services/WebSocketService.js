const WebSocket = require('ws');
const DataSimulator = require('./DataSimulator');
const FaultAnalysisClient = require('./FaultAnalysisClient');

class WebSocketService {
  constructor(server) {
    this.wss = new WebSocket.Server({ server });
    this.clients = new Map();
    this.simulator = new DataSimulator(parseInt(process.env.DATA_SIMULATION_INTERVAL) || 1000);
    this.faultClient = new FaultAnalysisClient();
    this.isPlaybackMode = false;
    this.playbackTimer = null;
    this.playbackStartTime = null;
    this.playbackEndTime = null;
    this.playbackCurrentTime = null;
    this.playbackSpeed = 1;
    this.seekDebounceTimer = null;
    this.isPlaybackRunning = false;
    this.deviceFaultStates = new Map();
    this.faultCheckInterval = null;
  }

  async initialize() {
    await this.simulator.initialize();
    
    this.wss.on('connection', (ws) => {
      const clientId = Date.now().toString();
      this.clients.set(clientId, ws);
      console.log(`Client connected: ${clientId}. Total: ${this.clients.size}`);

      ws.on('message', async (message) => {
        try {
          const data = JSON.parse(message);
          this.handleMessage(ws, data);
        } catch (error) {
          console.error('Message parsing error:', error);
        }
      });

      ws.on('close', () => {
        this.clients.delete(clientId);
        console.log(`Client disconnected: ${clientId}. Total: ${this.clients.size}`);
        
        if (this.clients.size === 0) {
          this.stopRealTimeData();
          this.stopPlayback();
        }
      });

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    });

    console.log('WebSocket service initialized');
  }

  async handleMessage(ws, data) {
    switch (data.type) {
      case 'start_realtime':
        this.startRealTimeData();
        break;
      case 'stop_realtime':
        this.stopRealTimeData();
        break;
      case 'start_playback':
        this.startPlayback(data.startTime, data.endTime, data.speed || 1);
        break;
      case 'stop_playback':
        this.stopPlayback();
        break;
      case 'seek_time':
        this.seekToTime(data.time);
        break;
      default:
        console.log('Unknown message type:', data.type);
    }
  }

  startRealTimeData() {
    if (this.isPlaybackMode) {
      this.stopPlayback();
    }
    
    this.simulator.start(async (data) => {
      this.broadcast({
        type: 'realtime_data',
        data: data
      });

      await this.checkForFaults(data);
    });
  }

  async checkForFaults(deviceDataList) {
    for (const deviceData of deviceDataList) {
      const previousState = this.deviceFaultStates.get(deviceData.deviceId);

      const analysisResult = await this.faultClient.analyzeDevice({
        device_id: deviceData.deviceId,
        device_name: deviceData.deviceName,
        device_type: deviceData.deviceType,
        speed: deviceData.speed,
        temperature: deviceData.temperature,
        vibration: deviceData.vibration,
        status: deviceData.status
      });

      if (analysisResult.has_fault) {
        const isNewFault = !previousState || 
          previousState.fault_level !== analysisResult.fault_level ||
          JSON.stringify(previousState.fault_types) !== JSON.stringify(analysisResult.fault_types);

        if (isNewFault) {
          console.log(`⚠️  Fault detected on ${deviceData.deviceName}: ${analysisResult.fault_level}`);
          
          this.deviceFaultStates.set(deviceData.deviceId, {
            fault_level: analysisResult.fault_level,
            fault_types: analysisResult.fault_types,
            detected_at: new Date().toISOString()
          });

          this.broadcast({
            type: 'fault_alert',
            data: analysisResult
          });
        }
      } else if (previousState) {
        this.deviceFaultStates.delete(deviceData.deviceId);
        
        this.broadcast({
          type: 'fault_resolved',
          data: {
            device_id: deviceData.deviceId,
            device_name: deviceData.deviceName
          }
        });
      }
    }
  }

  stopRealTimeData() {
    this.simulator.stop();
  }

  startPlayback(startTime, endTime, speed = 1) {
    this.stopRealTimeData();
    this.stopPlayback();
    this.isPlaybackMode = true;
    this.isPlaybackRunning = true;
    this.playbackStartTime = new Date(startTime).getTime();
    this.playbackEndTime = new Date(endTime).getTime();
    this.playbackCurrentTime = this.playbackStartTime;
    this.playbackSpeed = speed;

    const DeviceMetric = require('../models/DeviceMetric');
    const stepMs = 1000 / speed;

    const playbackStep = async () => {
      if (!this.isPlaybackRunning) return;
      if (this.playbackCurrentTime >= this.playbackEndTime) {
        this.stopPlayback();
        return;
      }

      try {
        const snapshot = await DeviceMetric.getSnapshotAtTime(new Date(this.playbackCurrentTime).toISOString());
        this.broadcast({
          type: 'playback_data',
          data: snapshot,
          currentTime: new Date(this.playbackCurrentTime).toISOString()
        });
        this.playbackCurrentTime += stepMs;
      } catch (error) {
        console.error('Playback error:', error);
      }

      if (this.isPlaybackRunning) {
        this.playbackTimer = setTimeout(playbackStep, stepMs);
      }
    };

    playbackStep();
    console.log(`Playback started: ${startTime} to ${endTime}, speed: ${speed}x`);
  }

  stopPlayback() {
    if (this.playbackTimer) {
      clearTimeout(this.playbackTimer);
      this.playbackTimer = null;
    }
    if (this.seekDebounceTimer) {
      clearTimeout(this.seekDebounceTimer);
      this.seekDebounceTimer = null;
    }
    this.isPlaybackMode = false;
    this.isPlaybackRunning = false;
    this.broadcast({ type: 'playback_stopped' });
    console.log('Playback stopped');
  }

  seekToTime(targetTime) {
    if (this.seekDebounceTimer) {
      clearTimeout(this.seekDebounceTimer);
    }

    this.seekDebounceTimer = setTimeout(async () => {
      const DeviceMetric = require('../models/DeviceMetric');
      try {
        this.playbackCurrentTime = new Date(targetTime).getTime();
        const snapshot = await DeviceMetric.getSnapshotAtTime(targetTime);
        this.broadcast({
          type: 'playback_data',
          data: snapshot,
          currentTime: targetTime,
          isSeek: true
        });
      } catch (error) {
        console.error('Seek error:', error);
      }
    }, 100);
  }

  broadcast(message) {
    const data = JSON.stringify(message);
    this.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });
  }
}

module.exports = WebSocketService;
