export class WebSocketClient {
  constructor(url) {
    this.url = url
    this.ws = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    this.reconnectDelay = 3000
    
    this.onConnect = null
    this.onDisconnect = null
    this.onRealtimeData = null
    this.onPlaybackData = null
    this.onPlaybackStopped = null
    this.onFaultAlert = null
    this.onFaultResolved = null
    this.onError = null
  }

  connect() {
    try {
      this.ws = new WebSocket(this.url)
      
      this.ws.onopen = () => {
        console.log('WebSocket connected')
        this.reconnectAttempts = 0
        if (this.onConnect) this.onConnect()
      }

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          this.handleMessage(message)
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error)
        }
      }

      this.ws.onclose = () => {
        console.log('WebSocket disconnected')
        if (this.onDisconnect) this.onDisconnect()
        this.reconnect()
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        if (this.onError) this.onError(error)
      }
    } catch (error) {
      console.error('Failed to connect WebSocket:', error)
      this.reconnect()
    }
  }

  reconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++
      console.log(`Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`)
      setTimeout(() => this.connect(), this.reconnectDelay)
    } else {
      console.error('Max reconnect attempts reached')
    }
  }

  handleMessage(message) {
    switch (message.type) {
      case 'realtime_data':
        if (this.onRealtimeData) {
          this.onRealtimeData(message.data, false)
        }
        break
      case 'playback_data':
        if (this.onPlaybackData) {
          this.onPlaybackData(message.data, message.currentTime, message.isSeek || false)
        }
        break
      case 'playback_stopped':
        if (this.onPlaybackStopped) {
          this.onPlaybackStopped()
        }
        break
      case 'fault_alert':
        if (this.onFaultAlert) {
          this.onFaultAlert(message.data)
        }
        break
      case 'fault_resolved':
        if (this.onFaultResolved) {
          this.onFaultResolved(message.data)
        }
        break
      default:
        console.log('Unknown message type:', message.type)
    }
  }

  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    } else {
      console.warn('WebSocket not connected, message queued')
    }
  }

  startRealtime() {
    this.send({ type: 'start_realtime' })
  }

  stopRealtime() {
    this.send({ type: 'stop_realtime' })
  }

  startPlayback(startTime, endTime, speed = 1) {
    this.send({
      type: 'start_playback',
      startTime,
      endTime,
      speed
    })
  }

  stopPlayback() {
    this.send({ type: 'stop_playback' })
  }

  seekToTime(time) {
    this.send({ type: 'seek_time', time })
  }

  disconnect() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }
}
