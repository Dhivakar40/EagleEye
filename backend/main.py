from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import sqlite3

app = FastAPI(title="Sentinel-SOC", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for development to handle port changes
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"status": "Sentinel-SOC Backend Online"}

@app.get("/api/anomalies")
def get_anomalies():
    conn = sqlite3.connect("sentinel.db")
    conn.row_factory = sqlite3.Row
    # JOIN with logs and users to get identity info
    query = """
    SELECT a.*, l.username, u.role, u.email
    FROM anomalies a
    JOIN logs l ON a.log_id = l.id
    JOIN users u ON l.username = u.username
    WHERE a.status = 'NEW'
    ORDER BY a.risk_score DESC
    """
    anomalies = conn.execute(query).fetchall()
    conn.close()
    return [dict(a) for a in anomalies]

@app.get("/api/anomalies/{username}/history")
def get_user_history(username: str):
    conn = sqlite3.connect("sentinel.db")
    conn.row_factory = sqlite3.Row
    # Get last 3 days of risk scores for sparkline
    query = """
    SELECT a.risk_score, a.timestamp
    FROM anomalies a
    JOIN logs l ON a.log_id = l.id
    WHERE l.username = ?
    ORDER BY a.timestamp ASC
    """
    history = conn.execute(query, (username,)).fetchall()
    conn.close()
    return [dict(h) for h in history]

@app.patch("/api/anomalies/{anomaly_id}")
def update_anomaly_status(anomaly_id: int, status: str):
    conn = sqlite3.connect("sentinel.db")
    conn.execute("UPDATE anomalies SET status = ? WHERE id = ?", (status, anomaly_id))
    conn.commit()
    conn.close()
    return {"status": "success"}

@app.get("/api/logs")
def get_logs(limit: int = 100, start: str = None, end: str = None):
    conn = sqlite3.connect("sentinel.db")
    conn.row_factory = sqlite3.Row
    
    if start and end:
        query = "SELECT * FROM logs WHERE timestamp BETWEEN ? AND ? ORDER BY timestamp ASC"
        logs = conn.execute(query, (start, end)).fetchall()
    else:
        logs = conn.execute("SELECT * FROM logs ORDER BY timestamp DESC LIMIT ?", (limit,)).fetchall()
        
    conn.close()
    return [dict(l) for l in logs]
