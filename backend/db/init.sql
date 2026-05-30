CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL,
    position_x FLOAT NOT NULL,
    position_y FLOAT NOT NULL,
    position_z FLOAT NOT NULL,
    status VARCHAR(20) DEFAULT 'running',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE device_metrics (
    time TIMESTAMPTZ NOT NULL,
    device_id INTEGER REFERENCES devices(id),
    speed FLOAT,
    temperature FLOAT,
    vibration FLOAT,
    status VARCHAR(20)
);

SELECT create_hypertable('device_metrics', 'time');

CREATE INDEX idx_device_metrics_device_id ON device_metrics (device_id, time DESC);

INSERT INTO devices (name, type, position_x, position_y, position_z, status) VALUES
('CNC机床-001', 'cnc', -8, 0, -5, 'running'),
('CNC机床-002', 'cnc', -8, 0, 5, 'running'),
('机械臂-A1', 'robot', 0, 0, 0, 'running'),
('传送带-主', 'conveyor', 8, 0, -5, 'running'),
('传送带-辅', 'conveyor', 8, 0, 5, 'idle'),
('空压机-01', 'compressor', -4, 0, -8, 'running'),
('焊接机器人-W1', 'welding', 4, 0, -8, 'running'),
('检测站-QC1', 'inspection', 0, 0, 8, 'maintenance');
