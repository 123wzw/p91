# 工业设备数字孪生监控平台

一个基于 Three.js + Node.js + WebSocket + TimescaleDB 的工业设备数字孪生监控平台。

## 功能特性

- 🏭 **3D 工厂可视化**: 使用 Three.js 渲染逼真的工厂车间模型
- 📊 **实时数据监控**: WebSocket 推送设备实时状态（转速、温度、振动频率）
- 🎥 **历史数据回放**: 时间轴拖动查看过去某时刻的车间状态
- 📈 **趋势分析图表**: 点击设备显示详细的历史数据趋势图
- 🚨 **设备状态指示**: 运行中/警告/故障/待机/维护 五种状态
- 🐳 **Docker 部署**: 一键部署完整技术栈

## 技术栈

**前端**:
- Vue 3 + Vite
- Three.js (3D 渲染)
- Chart.js (图表)
- WebSocket (实时通信)

**后端**:
- Node.js + Express
- WebSocket 服务
- TimescaleDB (时序数据库)

## 快速开始

### 方式一：Docker Compose 部署 (推荐)

```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

访问: http://localhost:3000

### 方式二：本地开发

**启动数据库**:
```bash
docker-compose up timescaledb -d
```

**启动后端**:
```bash
cd backend
npm install
npm run dev
```

**启动前端**:
```bash
cd frontend
npm install
npm run dev
```

访问: http://localhost:3000

## 项目结构

```
.
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── models/         # 数据模型
│   │   ├── routes/         # API 路由
│   │   ├── services/       # 业务服务
│   │   └── server.js       # 入口文件
│   ├── db/init.sql         # 数据库初始化
│   └── Dockerfile
├── frontend/               # 前端应用
│   ├── src/
│   │   ├── utils/          # 工具类
│   │   │   ├── Scene3D.js     # Three.js 场景
│   │   │   ├── WebSocketClient.js  # WebSocket 客户端
│   │   │   └── ChartManager.js    # 图表管理器
│   │   ├── App.vue         # 主应用组件
│   │   └── main.js         # 入口文件
│   └── Dockerfile
└── docker-compose.yml      # Docker 编排
```

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查 |
| GET | `/api/devices` | 获取所有设备 |
| GET | `/api/devices/:id` | 获取设备详情 |
| GET | `/api/devices/:id/metrics/latest` | 获取最新指标 |
| GET | `/api/devices/:id/metrics/range` | 获取时间范围指标 |

## WebSocket 消息

### 客户端发送

```json
{ "type": "start_realtime" }
{ "type": "stop_realtime" }
{ "type": "start_playback", "startTime": "...", "endTime": "...", "speed": 1 }
{ "type": "stop_playback" }
{ "type": "seek_time", "time": "..." }
```

### 服务端推送

```json
{ "type": "realtime_data", "data": [...] }
{ "type": "playback_data", "data": [...], "currentTime": "..." }
```

## 设备类型

- **CNC 机床** (cnc)
- **机械臂** (robot) 
- **传送带** (conveyor)
- **空压机** (compressor)
- **焊接机器人** (welding)
- **检测站** (inspection)

## 状态说明

- 🟢 **running**: 正常运行
- 🟡 **warning**: 异常警告
- 🔴 **error**: 设备故障
- ⚪ **idle**: 待机状态
- 🔵 **maintenance**: 维护中
