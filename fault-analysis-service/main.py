from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import logging
from datetime import datetime
import math

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="故障分析微服务", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEVICE_THRESHOLDS = {
    "cnc": {
        "speed": {"warning": 3500, "critical": 4000},
        "temperature": {"warning": 55, "critical": 70},
        "vibration": {"warning": 3.5, "critical": 5.0}
    },
    "robot": {
        "speed": {"warning": 150, "critical": 180},
        "temperature": {"warning": 45, "critical": 55},
        "vibration": {"warning": 2.0, "critical": 3.0}
    },
    "conveyor": {
        "speed": {"warning": 5, "critical": 8},
        "temperature": {"warning": 40, "critical": 50},
        "vibration": {"warning": 1.5, "critical": 2.5}
    },
    "compressor": {
        "speed": {"warning": 1800, "critical": 2200},
        "temperature": {"warning": 75, "critical": 90},
        "vibration": {"warning": 5.0, "critical": 7.0}
    },
    "welding": {
        "speed": {"warning": 80, "critical": 100},
        "temperature": {"warning": 95, "critical": 110},
        "vibration": {"warning": 2.5, "critical": 4.0}
    },
    "inspection": {
        "speed": {"warning": 45, "critical": 60},
        "temperature": {"warning": 35, "critical": 45},
        "vibration": {"warning": 0.6, "critical": 1.0}
    }
}

FAULT_KNOWLEDGE_BASE = {
    "high_temperature": {
        "causes": [
            "冷却系统故障 - 冷却液不足或循环泵损坏",
            "润滑不良 - 润滑油过期或油量不足",
            "轴承磨损 - 长期运行未更换轴承",
            "环境温度过高 - 车间通风不良",
            "过载运行 - 设备长时间超负荷工作"
        ],
        "suggestions": [
            "立即检查冷却液液位和循环系统",
            "检测润滑油品质和油位，必要时更换",
            "使用红外测温仪定位具体发热点",
            "降低设备负载，运行30分钟后观察温度变化",
            "如温度持续升高，停机检修更换轴承"
        ],
        "severity": "high",
        "estimated_downtime": "2-4小时"
    },
    "high_vibration": {
        "causes": [
            "转子不平衡 - 叶轮或主轴积尘",
            "联轴器不对中 - 安装偏移",
            "基础松动 - 地脚螺栓松动",
            "齿轮磨损 - 传动齿轮间隙过大",
            "共振现象 - 与外部频率耦合"
        ],
        "suggestions": [
            "使用振动分析仪检测频谱特征",
            "检查并紧固所有地脚螺栓",
            "进行动平衡校正",
            "检测联轴器对中精度",
            "检查齿轮箱油液中的金属颗粒"
        ],
        "severity": "medium",
        "estimated_downtime": "1-3小时"
    },
    "speed_fluctuation": {
        "causes": [
            "电机控制器故障 - 变频器参数异常",
            "皮带打滑 - 传动皮带松弛",
            "负载波动 - 工件进料不稳定",
            "电压波动 - 供电系统不稳定",
            "编码器故障 - 转速反馈异常"
        ],
        "suggestions": [
            "检查变频器输出电流波形",
            "调整皮带张紧度，检查磨损情况",
            "检测供电电压稳定性",
            "校准编码器，检查连接线",
            "观察负载变化规律"
        ],
        "severity": "medium",
        "estimated_downtime": "1-2小时"
    },
    "combined_fault": {
        "causes": [
            "多重故障叠加 - 温度和振动同时异常",
            "系统性故障 - 传动链整体磨损",
            "维护缺失 - 长期未进行预防性维护",
            "设备老化 - 达到使用寿命周期"
        ],
        "suggestions": [
            "立即停机进行全面检查",
            "执行完整的预防性维护程序",
            "检测所有关键部件的磨损情况",
            "评估设备整体健康状态",
            "考虑安排计划性大修"
        ],
        "severity": "critical",
        "estimated_downtime": "4-8小时"
    }
}

class DeviceMetrics(BaseModel):
    device_id: int
    device_name: str
    device_type: str
    speed: float
    temperature: float
    vibration: float
    status: Optional[str] = None
    historical_data: Optional[List[Dict[str, Any]]] = None

class FaultAnalysisResult(BaseModel):
    device_id: int
    device_name: str
    device_type: str
    has_fault: bool
    fault_level: str
    fault_types: List[str]
    abnormal_metrics: List[Dict[str, Any]]
    analysis: Dict[str, Any]
    timestamp: str

@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

@app.get("/thresholds/{device_type}")
async def get_thresholds(device_type: str):
    if device_type not in DEVICE_THRESHOLDS:
        raise HTTPException(status_code=404, detail=f"Unknown device type: {device_type}")
    return DEVICE_THRESHOLDS[device_type]

@app.post("/analyze", response_model=FaultAnalysisResult)
async def analyze_fault(metrics: DeviceMetrics):
    device_type = metrics.device_type.lower()
    
    if device_type not in DEVICE_THRESHOLDS:
        raise HTTPException(status_code=404, detail=f"Unknown device type: {device_type}")
    
    thresholds = DEVICE_THRESHOLDS[device_type]
    
    abnormal_metrics = []
    fault_types = []
    fault_level = "normal"
    
    speed_ratio = metrics.speed / thresholds["speed"]["warning"] if thresholds["speed"]["warning"] > 0 else 0
    temp_ratio = metrics.temperature / thresholds["temperature"]["warning"]
    vib_ratio = metrics.vibration / thresholds["vibration"]["warning"]
    
    if metrics.speed > thresholds["speed"]["critical"]:
        abnormal_metrics.append({
            "metric": "speed",
            "value": metrics.speed,
            "threshold": thresholds["speed"]["critical"],
            "level": "critical"
        })
        fault_types.append("speed_fluctuation")
        fault_level = "critical"
    elif metrics.speed > thresholds["speed"]["warning"]:
        abnormal_metrics.append({
            "metric": "speed",
            "value": metrics.speed,
            "threshold": thresholds["speed"]["warning"],
            "level": "warning"
        })
        fault_types.append("speed_fluctuation")
        if fault_level != "critical":
            fault_level = "warning"
    
    if metrics.temperature > thresholds["temperature"]["critical"]:
        abnormal_metrics.append({
            "metric": "temperature",
            "value": metrics.temperature,
            "threshold": thresholds["temperature"]["critical"],
            "level": "critical"
        })
        fault_types.append("high_temperature")
        fault_level = "critical"
    elif metrics.temperature > thresholds["temperature"]["warning"]:
        abnormal_metrics.append({
            "metric": "temperature",
            "value": metrics.temperature,
            "threshold": thresholds["temperature"]["warning"],
            "level": "warning"
        })
        fault_types.append("high_temperature")
        if fault_level != "critical":
            fault_level = "warning"
    
    if metrics.vibration > thresholds["vibration"]["critical"]:
        abnormal_metrics.append({
            "metric": "vibration",
            "value": metrics.vibration,
            "threshold": thresholds["vibration"]["critical"],
            "level": "critical"
        })
        fault_types.append("high_vibration")
        fault_level = "critical"
    elif metrics.vibration > thresholds["vibration"]["warning"]:
        abnormal_metrics.append({
            "metric": "vibration",
            "value": metrics.vibration,
            "threshold": thresholds["vibration"]["warning"],
            "level": "warning"
        })
        fault_types.append("high_vibration")
        if fault_level != "critical":
            fault_level = "warning"
    
    if len(fault_types) >= 2:
        fault_types.append("combined_fault")
        fault_level = "critical"
    
    has_fault = len(fault_types) > 0
    
    analysis = {
        "causes": [],
        "suggestions": [],
        "severity": fault_level,
        "estimated_downtime": "0小时",
        "overall_health_score": calculate_health_score(speed_ratio, temp_ratio, vib_ratio)
    }
    
    if has_fault:
        all_causes = []
        all_suggestions = []
        max_downtime = "0小时"
        
        for fault_type in fault_types:
            if fault_type in FAULT_KNOWLEDGE_BASE:
                fault_info = FAULT_KNOWLEDGE_BASE[fault_type]
                all_causes.extend(fault_info["causes"][:2])
                all_suggestions.extend(fault_info["suggestions"][:2])
                if compare_downtime(fault_info["estimated_downtime"], max_downtime) > 0:
                    max_downtime = fault_info["estimated_downtime"]
        
        analysis["causes"] = list(set(all_causes))[:5]
        analysis["suggestions"] = list(set(all_suggestions))[:5]
        analysis["estimated_downtime"] = max_downtime
    
    result = FaultAnalysisResult(
        device_id=metrics.device_id,
        device_name=metrics.device_name,
        device_type=metrics.device_type,
        has_fault=has_fault,
        fault_level=fault_level,
        fault_types=fault_types,
        abnormal_metrics=abnormal_metrics,
        analysis=analysis,
        timestamp=datetime.now().isoformat()
    )
    
    logger.info(f"Fault analysis for {metrics.device_name}: {fault_level}, faults: {fault_types}")
    
    return result

def calculate_health_score(speed_ratio: float, temp_ratio: float, vib_ratio: float) -> float:
    weights = [0.3, 0.4, 0.3]
    ratios = [min(speed_ratio, 2.0), min(temp_ratio, 2.0), min(vib_ratio, 2.0)]
    
    weighted_sum = sum(w * r for w, r in zip(weights, ratios))
    health_score = max(0, 100 - (weighted_sum - 1) * 100)
    
    return round(health_score, 1)

def compare_downtime(d1: str, d2: str) -> int:
    def parse_time(s: str) -> float:
        parts = s.replace("小时", "").split("-")
        return sum(float(p) for p in parts) / len(parts)
    
    t1, t2 = parse_time(d1), parse_time(d2)
    return 1 if t1 > t2 else (-1 if t1 < t2 else 0)

@app.post("/batch-analyze")
async def batch_analyze(devices: List[DeviceMetrics]):
    results = []
    for device in devices:
        try:
            result = await analyze_fault(device)
            results.append(result)
        except Exception as e:
            logger.error(f"Error analyzing {device.device_name}: {e}")
    
    return {"results": results, "count": len(results)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
