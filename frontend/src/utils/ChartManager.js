import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

export class ChartManager {
  constructor(canvas) {
    this.canvas = canvas
    this.chart = null
    this.init()
  }

  init() {
    const ctx = this.canvas.getContext('2d')
    
    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: '转速 (RPM)',
            data: [],
            borderColor: '#1890ff',
            backgroundColor: 'rgba(24, 144, 255, 0.1)',
            tension: 0.4,
            yAxisID: 'y'
          },
          {
            label: '温度 (°C)',
            data: [],
            borderColor: '#fa8c16',
            backgroundColor: 'rgba(250, 140, 22, 0.1)',
            tension: 0.4,
            yAxisID: 'y1'
          },
          {
            label: '振动 (Hz)',
            data: [],
            borderColor: '#52c41a',
            backgroundColor: 'rgba(82, 196, 26, 0.1)',
            tension: 0.4,
            yAxisID: 'y2'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              color: '#ffffff',
              font: { size: 11 }
            }
          }
        },
        scales: {
          x: {
            type: 'category',
            ticks: {
              color: '#a0a0b0',
              maxTicksLimit: 8,
              font: { size: 10 }
            },
            grid: {
              color: 'rgba(100, 150, 255, 0.1)'
            }
          },
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            title: {
              display: true,
              text: 'RPM',
              color: '#1890ff',
              font: { size: 10 }
            },
            ticks: {
              color: '#a0a0b0',
              font: { size: 10 }
            },
            grid: {
              color: 'rgba(100, 150, 255, 0.1)'
            }
          },
          y1: {
            type: 'linear',
            display: true,
            position: 'right',
            title: {
              display: true,
              text: '°C',
              color: '#fa8c16',
              font: { size: 10 }
            },
            ticks: {
              color: '#a0a0b0',
              font: { size: 10 }
            },
            grid: {
              drawOnChartArea: false
            }
          },
          y2: {
            type: 'linear',
            display: false,
            position: 'right'
          }
        }
      }
    })
  }

  updateChart(data) {
    if (!this.chart || !data || data.length === 0) return

    const labels = data.map(item => {
      const time = new Date(item.bucket || item.time)
      return time.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    })

    const speedData = data.map(item => item.avg_speed !== undefined ? item.avg_speed : item.speed)
    const tempData = data.map(item => item.avg_temperature !== undefined ? item.avg_temperature : item.temperature)
    const vibrationData = data.map(item => item.avg_vibration !== undefined ? item.avg_vibration : item.vibration)

    this.chart.data.labels = labels
    this.chart.data.datasets[0].data = speedData
    this.chart.data.datasets[1].data = tempData
    this.chart.data.datasets[2].data = vibrationData
    
    this.chart.update('none')
  }

  destroy() {
    if (this.chart) {
      this.chart.destroy()
      this.chart = null
    }
  }
}
