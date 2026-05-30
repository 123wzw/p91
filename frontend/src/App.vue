<template>
  <div class="app-container">
    <div ref="sceneContainer" class="scene-container"></div>
    
    <div class="header panel">
      <h1>🏭 工业设备数字孪生监控平台</h1>
      <div class="header-info">
        <span class="connection-status" :class="{ connected: isConnected }">
          {{ isConnected ? '● 已连接' : '○ 未连接' }}
        </span>
        <span class="current-time">{{ currentTime }}</span>
      </div>
    </div>

    <div class="left-panel panel scrollbar">
      <h3>设备列表</h3>
      <div class="device-list">
        <div 
          v-for="device in devices" 
          :key="device.id"
          class="device-item"
          :class="{ active: selectedDevice?.id === device.id }"
          @click="selectDevice(device)"
        >
          <span class="device-name">{{ device.name }}</span>
          <span class="device-status" :class="'status-' + getDeviceStatus(device.id)">
            {{ getStatusText(getDeviceStatus(device.id)) }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="selectedDevice" class="right-panel panel scrollbar">
      <div class="panel-header">
        <h3>{{ selectedDevice.name }}</h3>
        <button class="close-btn" @click="selectedDevice = null">×</button>
      </div>
      
      <div class="metrics-grid">
        <div class="metric-card">
          <div class="metric-label">转速 (RPM)</div>
          <div class="metric-value">{{ getMetricValue(selectedDevice.id, 'speed') }}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">温度 (°C)</div>
          <div class="metric-value" :class="{ warning: getMetricValue(selectedDevice.id, 'temperature') > 60 }">
            {{ getMetricValue(selectedDevice.id, 'temperature') }}
          </div>
        </div>
        <div class="metric-card">
          <div class="metric-label">振动频率 (Hz)</div>
          <div class="metric-value" :class="{ warning: getMetricValue(selectedDevice.id, 'vibration') > 3 }">
            {{ getMetricValue(selectedDevice.id, 'vibration') }}
          </div>
        </div>
      </div>

      <div class="chart-container">
        <h4>趋势分析</h4>
        <canvas ref="chartCanvas"></canvas>
      </div>
    </div>

    <div class="bottom-panel panel">
      <div class="timeline-controls">
        <button class="btn" @click="toggleRealtime" :disabled="isPlayback">
          {{ isRealtime ? '⏹ 停止实时' : '▶ 开始实时' }}
        </button>
        <button class="btn" @click="togglePlayback" :disabled="isRealtime">
          {{ isPlayback ? '⏸ 暂停回放' : '▶ 历史回放' }}
        </button>
        <select v-model="playbackSpeed" :disabled="!isPlayback">
          <option value="0.5">0.5x</option>
          <option value="1">1x</option>
          <option value="2">2x</option>
          <option value="5">5x</option>
        </select>
      </div>
      
      <div class="timeline">
        <input 
          type="range" 
          :min="playbackStartTime" 
          :max="playbackEndTime" 
          v-model="currentPlaybackTime"
          @input="onTimelineDrag"
          @change="seekToTime"
          :disabled="!isPlayback"
        />
        <div class="time-display">
          <span>{{ formatTime(playbackStartTime) }}</span>
          <span class="current-playback-time">{{ formatTime(currentPlaybackTime) }}</span>
          <span>{{ formatTime(playbackEndTime) }}</span>
        </div>
      </div>
    </div>

    <div v-if="hoveredDevice" class="tooltip panel">
      <div class="tooltip-title">{{ hoveredDevice.deviceName }}</div>
      <div class="tooltip-metrics">
        <div>转速: {{ hoveredDevice.speed }} RPM</div>
        <div>温度: {{ hoveredDevice.temperature }}°C</div>
        <div>振动: {{ hoveredDevice.vibration }} Hz</div>
      </div>
    </div>

    <div v-if="activeFaultAlert" class="fault-alert-modal">
      <div class="fault-alert-overlay" @click="dismissFaultAlert"></div>
      <div class="fault-alert-panel panel" :class="'fault-' + activeFaultAlert.fault_level">
        <div class="fault-alert-header">
          <div class="fault-icon">⚠️</div>
          <div class="fault-title">
            <h3>设备故障告警</h3>
            <span class="fault-device">{{ activeFaultAlert.device_name }}</span>
          </div>
          <button class="close-btn" @click="dismissFaultAlert">×</button>
        </div>
        
        <div class="fault-level-badge" :class="'level-' + activeFaultAlert.fault_level">
          {{ getFaultLevelText(activeFaultAlert.fault_level) }}
        </div>

        <div class="fault-section">
          <h4>异常指标</h4>
          <div class="abnormal-metrics">
            <div v-for="metric in activeFaultAlert.abnormal_metrics" :key="metric.metric" class="abnormal-metric">
              <span class="metric-name">{{ getMetricName(metric.metric) }}</span>
              <span class="metric-value">{{ metric.value }}</span>
              <span class="metric-threshold">(阈值: {{ metric.threshold }})</span>
              <span class="metric-level" :class="'level-' + metric.level">{{ metric.level }}</span>
            </div>
          </div>
        </div>

        <div class="fault-section">
          <h4>健康评分</h4>
          <div class="health-score">
            <div class="score-bar">
              <div 
                class="score-fill" 
                :style="{ width: activeFaultAlert.analysis.overall_health_score + '%' }"
                :class="getScoreClass(activeFaultAlert.analysis.overall_health_score)"
              ></div>
            </div>
            <span class="score-value">{{ activeFaultAlert.analysis.overall_health_score }}%</span>
          </div>
        </div>

        <div class="fault-section">
          <h4>可能原因</h4>
          <ul class="causes-list">
            <li v-for="(cause, index) in activeFaultAlert.analysis.causes" :key="index">
              {{ cause }}
            </li>
          </ul>
        </div>

        <div class="fault-section">
          <h4>维修建议</h4>
          <ul class="suggestions-list">
            <li v-for="(suggestion, index) in activeFaultAlert.analysis.suggestions" :key="index">
              {{ suggestion }}
            </li>
          </ul>
        </div>

        <div class="fault-footer">
          <span class="estimated-downtime">
            预计停机时间: {{ activeFaultAlert.analysis.estimated_downtime }}
          </span>
          <button class="btn btn-primary" @click="dismissFaultAlert">
            知道了
          </button>
        </div>
      </div>
    </div>

    <div class="fault-indicator" v-if="faultDevices.size > 0">
      <div class="fault-count">
        <span class="fault-icon">🔔</span>
        <span class="count-number">{{ faultDevices.size }}</span>
      </div>
      <div class="fault-list-mini">
        <div 
          v-for="device in Array.from(faultDevices.values())" 
          :key="device.data.device_id"
          class="fault-item-mini"
          @click="showFaultDetails(device.data)"
        >
          <span>{{ device.data.device_name }}</span>
          <span class="mini-level" :class="'level-' + device.level">{{ device.level }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick, watch } from 'vue'
import { Scene3D } from './utils/Scene3D.js'
import { WebSocketClient } from './utils/WebSocketClient.js'
import { ChartManager } from './utils/ChartManager.js'

const sceneContainer = ref(null)
const chartCanvas = ref(null)

const isConnected = ref(false)
const isRealtime = ref(false)
const isPlayback = ref(false)
const currentTime = ref('')

const devices = ref([])
const deviceMetrics = ref({})
const selectedDevice = ref(null)
const hoveredDevice = ref(null)

const playbackSpeed = ref('1')
const playbackStartTime = ref(Date.now() - 3600000)
const playbackEndTime = ref(Date.now())
const currentPlaybackTime = ref(Date.now() - 1800000)

const faultDevices = ref(new Map())
const activeFaultAlert = ref(null)

let scene3D = null
let wsClient = null
let chartManager = null
let timeInterval = null
let seekDebounceTimer = null

const getFaultLevelText = (level) => {
  const texts = {
    normal: '正常',
    warning: '预警',
    critical: '严重故障'
  }
  return texts[level] || level
}

const getMetricName = (metric) => {
  const names = {
    speed: '转速',
    temperature: '温度',
    vibration: '振动'
  }
  return names[metric] || metric
}

const getScoreClass = (score) => {
  if (score >= 80) return 'score-good'
  if (score >= 60) return 'score-medium'
  return 'score-bad'
}

const dismissFaultAlert = () => {
  activeFaultAlert.value = null
}

const showFaultDetails = (faultData) => {
  activeFaultAlert.value = faultData
}

const getDeviceStatus = (deviceId) => {
  return deviceMetrics.value[deviceId]?.status || 'idle'
}

const getStatusText = (status) => {
  const texts = {
    running: '运行中',
    warning: '警告',
    error: '故障',
    idle: '待机',
    maintenance: '维护中'
  }
  return texts[status] || status
}

const getMetricValue = (deviceId, metric) => {
  return deviceMetrics.value[deviceId]?.[metric] || '-'
}

const formatTime = (timestamp) => {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

const selectDevice = async (device) => {
  selectedDevice.value = device
  await nextTick()
  
  if (chartCanvas.value && selectedDevice.value) {
    if (!chartManager) {
      chartManager = new ChartManager(chartCanvas.value)
    }
    
    const endTime = new Date()
    const startTime = new Date(endTime.getTime() - 3600000)
    
    try {
      const response = await fetch(
        `/api/devices/${device.id}/metrics/range?startTime=${startTime.toISOString()}&endTime=${endTime.toISOString()}&bucket=1m`
      )
      const data = await response.json()
      chartManager.updateChart(data)
    } catch (error) {
      console.error('Failed to fetch metrics:', error)
    }
  }
}

const toggleRealtime = () => {
  if (isRealtime.value) {
    wsClient.stopRealtime()
    isRealtime.value = false
  } else {
    wsClient.startRealtime()
    isRealtime.value = true
    isPlayback.value = false
  }
}

const togglePlayback = () => {
  if (isPlayback.value) {
    wsClient.stopPlayback()
    isPlayback.value = false
  } else {
    const startTime = new Date(playbackStartTime.value).toISOString()
    const endTime = new Date(playbackEndTime.value).toISOString()
    wsClient.startPlayback(startTime, endTime, parseFloat(playbackSpeed.value))
    isPlayback.value = true
    isRealtime.value = false
  }
}

const onTimelineDrag = () => {
}

const seekToTime = () => {
  if (seekDebounceTimer) {
    clearTimeout(seekDebounceTimer)
  }
  
  seekDebounceTimer = setTimeout(() => {
    const targetTime = new Date(parseInt(currentPlaybackTime.value)).toISOString()
    wsClient.seekToTime(targetTime)
  }, 50)
}

let lastUpdateTime = 0
const updateMetrics = (data, isSeek = false) => {
  const now = Date.now()
  
  if (!isSeek && now - lastUpdateTime < 50) {
    return
  }
  lastUpdateTime = now

  data.forEach(item => {
    const id = item.device_id || item.deviceId
    const current = deviceMetrics.value[id]
    
    if (!current || 
        current.speed !== item.speed || 
        current.temperature !== item.temperature || 
        current.vibration !== item.vibration ||
        current.status !== item.status) {
      deviceMetrics.value[id] = {
        speed: item.speed,
        temperature: item.temperature,
        vibration: item.vibration,
        status: item.status
      }
    }
  })
  
  if (scene3D) {
    scene3D.updateDeviceMetrics(data, isSeek)
  }
}

const onDeviceHover = (deviceData) => {
  hoveredDevice.value = deviceData
}

const onDeviceLeave = () => {
  hoveredDevice.value = null
}

const onDeviceClick = (deviceData) => {
  const device = devices.value.find(d => d.id === deviceData.deviceId)
  if (device) {
    selectDevice(device)
  }
}

onMounted(async () => {
  try {
    const response = await fetch('/api/devices')
    devices.value = await response.json()
  } catch (error) {
    console.error('Failed to fetch devices:', error)
    devices.value = [
      { id: 1, name: 'CNC机床-001', type: 'cnc', position_x: -8, position_y: 0, position_z: -5 },
      { id: 2, name: 'CNC机床-002', type: 'cnc', position_x: -8, position_y: 0, position_z: 5 },
      { id: 3, name: '机械臂-A1', type: 'robot', position_x: 0, position_y: 0, position_z: 0 },
      { id: 4, name: '传送带-主', type: 'conveyor', position_x: 8, position_y: 0, position_z: -5 },
      { id: 5, name: '传送带-辅', type: 'conveyor', position_x: 8, position_y: 0, position_z: 5 },
      { id: 6, name: '空压机-01', type: 'compressor', position_x: -4, position_y: 0, position_z: -8 },
      { id: 7, name: '焊接机器人-W1', type: 'welding', position_x: 4, position_y: 0, position_z: -8 },
      { id: 8, name: '检测站-QC1', type: 'inspection', position_x: 0, position_y: 0, position_z: 8 }
    ]
  }

  scene3D = new Scene3D(sceneContainer.value)
  scene3D.createDevices(devices.value)
  scene3D.onDeviceHover = onDeviceHover
  scene3D.onDeviceLeave = onDeviceLeave
  scene3D.onDeviceClick = onDeviceClick
  scene3D.onFaultDetected = (deviceId, deviceName, faultData) => {
    if (faultData && faultData.fault_level === 'critical') {
      activeFaultAlert.value = faultData
    }
  }
  scene3D.animate()

  const wsUrl = `ws://${window.location.hostname}:3001`
  wsClient = new WebSocketClient(wsUrl)
  
  wsClient.onConnect = () => {
    isConnected.value = true
  }
  
  wsClient.onDisconnect = () => {
    isConnected.value = false
    isRealtime.value = false
    isPlayback.value = false
  }
  
  wsClient.onRealtimeData = (data, isSeek) => {
    updateMetrics(data, isSeek)
  }
  
  wsClient.onPlaybackData = (data, timestamp, isSeek) => {
    updateMetrics(data, isSeek)
    if (timestamp) {
      currentPlaybackTime.value = new Date(timestamp).getTime()
    }
  }
  
  wsClient.onPlaybackStopped = () => {
    isPlayback.value = false
  }
  
  wsClient.onFaultAlert = (faultData) => {
    const deviceId = faultData.device_id || faultData.deviceId
    faultDevices.value.set(deviceId, {
      level: faultData.fault_level,
      data: faultData
    })
    
    if (scene3D) {
      scene3D.setDeviceFault(deviceId, true, faultData.fault_level, faultData)
    }
    
    faultDevices.value = new Map(faultDevices.value)
  }
  
  wsClient.onFaultResolved = (data) => {
    const deviceId = data.device_id || data.deviceId
    faultDevices.value.delete(deviceId)
    
    if (scene3D) {
      scene3D.setDeviceFault(deviceId, false, 'normal')
    }
    
    faultDevices.value = new Map(faultDevices.value)
    
    if (activeFaultAlert.value && 
        (activeFaultAlert.value.device_id === deviceId || activeFaultAlert.value.deviceId === deviceId)) {
      activeFaultAlert.value = null
    }
  }
  
  wsClient.connect()

  timeInterval = setInterval(() => {
    currentTime.value = new Date().toLocaleString('zh-CN')
  }, 1000)
})

onUnmounted(() => {
  if (timeInterval) clearInterval(timeInterval)
  if (seekDebounceTimer) clearTimeout(seekDebounceTimer)
  if (scene3D) scene3D.dispose()
  if (wsClient) wsClient.disconnect()
  if (chartManager) chartManager.destroy()
})

watch(playbackSpeed, (newSpeed) => {
  if (isPlayback.value) {
    togglePlayback()
    togglePlayback()
  }
})
</script>

<style scoped>
.app-container {
  width: 100vw;
  height: 100vh;
  position: relative;
}

.scene-container {
  width: 100%;
  height: 100%;
}

.header {
  position: absolute;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 15px 40px;
  display: flex;
  align-items: center;
  gap: 30px;
  z-index: 100;
}

.header h1 {
  font-size: 20px;
  margin: 0;
}

.header-info {
  display: flex;
  gap: 20px;
  font-size: 14px;
}

.connection-status {
  color: var(--text-secondary);
}

.connection-status.connected {
  color: var(--success-color);
}

.current-time {
  font-family: 'Courier New', monospace;
}

.left-panel {
  position: absolute;
  top: 100px;
  left: 20px;
  width: 250px;
  max-height: calc(100vh - 200px);
  padding: 15px;
  overflow-y: auto;
  z-index: 100;
}

.left-panel h3 {
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-color);
}

.device-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.device-item {
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: all 0.3s ease;
  background: rgba(255, 255, 255, 0.03);
}

.device-item:hover {
  background: rgba(100, 150, 255, 0.1);
}

.device-item.active {
  background: rgba(24, 144, 255, 0.2);
  border: 1px solid var(--primary-color);
}

.device-name {
  font-size: 14px;
}

.device-status {
  font-size: 12px;
}

.right-panel {
  position: absolute;
  top: 100px;
  right: 20px;
  width: 350px;
  max-height: calc(100vh - 200px);
  padding: 15px;
  overflow-y: auto;
  z-index: 100;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-color);
}

.panel-header h3 {
  margin: 0;
}

.close-btn {
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 24px;
  cursor: pointer;
  line-height: 1;
}

.close-btn:hover {
  color: var(--text-primary);
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

.metric-card {
  text-align: center;
  padding: 15px 10px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
}

.metric-card .warning {
  color: var(--warning-color);
}

.chart-container {
  margin-top: 20px;
}

.chart-container h4 {
  margin-bottom: 10px;
}

.chart-container canvas {
  width: 100% !important;
  height: 200px !important;
}

.bottom-panel {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  width: 80%;
  max-width: 900px;
  padding: 20px;
  z-index: 100;
}

.timeline-controls {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
  align-items: center;
}

.timeline-controls select {
  padding: 8px 12px;
  border-radius: 4px;
  background: var(--bg-dark);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.timeline input[type="range"] {
  width: 100%;
  height: 8px;
  -webkit-appearance: none;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  outline: none;
}

.timeline input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 20px;
  height: 20px;
  background: var(--primary-color);
  border-radius: 50%;
  cursor: pointer;
}

.time-display {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
  font-family: 'Courier New', monospace;
}

.current-playback-time {
  color: var(--primary-color);
  font-weight: bold;
}

.tooltip {
  position: absolute;
  padding: 12px;
  z-index: 1000;
  pointer-events: none;
  min-width: 180px;
}

.tooltip-title {
  font-weight: bold;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-color);
}

.tooltip-metrics {
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.fault-alert-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fault-alert-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(5px);
}

.fault-alert-panel {
  position: relative;
  width: 90%;
  max-width: 500px;
  max-height: 80vh;
  overflow-y: auto;
  padding: 25px;
  animation: faultPopup 0.3s ease;
}

.fault-alert-panel.fault-critical {
  border: 2px solid var(--error-color);
  box-shadow: 0 0 30px rgba(245, 34, 45, 0.4);
}

.fault-alert-panel.fault-warning {
  border: 2px solid var(--warning-color);
  box-shadow: 0 0 30px rgba(250, 173, 20, 0.3);
}

@keyframes faultPopup {
  from {
    transform: scale(0.8);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.fault-alert-header {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 2px solid var(--border-color);
}

.fault-alert-header .fault-icon {
  font-size: 40px;
  animation: faultPulse 1s infinite;
}

@keyframes faultPulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.1); }
}

.fault-alert-header h3 {
  margin: 0;
  font-size: 20px;
  color: var(--error-color);
}

.fault-device {
  font-size: 16px;
  color: var(--text-secondary);
}

.fault-level-badge {
  display: inline-block;
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 14px;
  font-weight: bold;
  margin-bottom: 20px;
}

.fault-level-badge.level-critical {
  background: rgba(245, 34, 45, 0.2);
  color: var(--error-color);
  animation: criticalBlink 1s infinite;
}

.fault-level-badge.level-warning {
  background: rgba(250, 173, 20, 0.2);
  color: var(--warning-color);
}

@keyframes criticalBlink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}

.fault-section {
  margin-bottom: 20px;
}

.fault-section h4 {
  margin-bottom: 10px;
  font-size: 14px;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 1px;
}

.abnormal-metrics {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.abnormal-metric {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
}

.abnormal-metric .metric-name {
  flex: 1;
  font-weight: 500;
}

.abnormal-metric .metric-value {
  font-family: 'Courier New', monospace;
  font-weight: bold;
  color: var(--warning-color);
}

.abnormal-metric .metric-threshold {
  font-size: 12px;
  color: var(--text-secondary);
}

.abnormal-metric .metric-level {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: bold;
}

.metric-level.level-critical {
  background: rgba(245, 34, 45, 0.3);
  color: var(--error-color);
}

.metric-level.level-warning {
  background: rgba(250, 173, 20, 0.3);
  color: var(--warning-color);
}

.health-score {
  display: flex;
  align-items: center;
  gap: 15px;
}

.score-bar {
  flex: 1;
  height: 12px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  overflow: hidden;
}

.score-fill {
  height: 100%;
  transition: width 0.5s ease;
  border-radius: 6px;
}

.score-fill.score-good { background: linear-gradient(90deg, #52c41a, #73d13d); }
.score-fill.score-medium { background: linear-gradient(90deg, #faad14, #ffc53d); }
.score-fill.score-bad { background: linear-gradient(90deg, #f5222d, #ff4d4f); }

.score-value {
  font-size: 24px;
  font-weight: bold;
  font-family: 'Courier New', monospace;
  min-width: 60px;
  text-align: right;
}

.causes-list, .suggestions-list {
  padding-left: 20px;
  margin: 0;
}

.causes-list li, .suggestions-list li {
  margin-bottom: 8px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.causes-list li {
  color: #ff9c6e;
}

.suggestions-list li {
  color: #95de64;
}

.fault-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 15px;
  margin-top: 15px;
  border-top: 1px solid var(--border-color);
}

.estimated-downtime {
  font-size: 14px;
  color: var(--text-secondary);
}

.btn-primary {
  background: linear-gradient(135deg, #1890ff, #40a9ff);
  padding: 10px 24px;
}

.fault-indicator {
  position: fixed;
  top: 100px;
  right: 20px;
  z-index: 1500;
}

.fault-count {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 15px;
  background: rgba(245, 34, 45, 0.2);
  border: 1px solid var(--error-color);
  border-radius: 8px;
  cursor: pointer;
  animation: faultPulse 2s infinite;
}

.fault-count .fault-icon {
  font-size: 20px;
}

.count-number {
  font-size: 18px;
  font-weight: bold;
  color: var(--error-color);
}

.fault-list-mini {
  display: none;
  margin-top: 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
}

.fault-indicator:hover .fault-list-mini {
  display: block;
}

.fault-item-mini {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  cursor: pointer;
  transition: background 0.2s;
}

.fault-item-mini:hover {
  background: rgba(255, 255, 255, 0.05);
}

.mini-level {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: bold;
}

.mini-level.level-critical {
  background: rgba(245, 34, 45, 0.3);
  color: var(--error-color);
}

.mini-level.level-warning {
  background: rgba(250, 173, 20, 0.3);
  color: var(--warning-color);
}
</style>
