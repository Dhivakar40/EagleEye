import sqlite3
import pandas as pd
from datetime import datetime

DB_PATH = "sentinel.db"

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    # Users table
    conn.execute('''
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL,
        email TEXT,
        ip_address TEXT
    )
    ''')
    
    # Logs table (Time-series events)
    conn.execute('''
    CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME NOT NULL,
        username TEXT NOT NULL,
        event_type TEXT NOT NULL,
        details TEXT,
        source_ip TEXT,
        volume_mb REAL DEFAULT 0,
        FOREIGN KEY(username) REFERENCES users(username)
    )
    ''')
    
    # Anomalies/Alerts table
    conn.execute('''
    CREATE TABLE IF NOT EXISTS anomalies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        log_id INTEGER,
        risk_score REAL,
        description TEXT,
        mitre_id TEXT, -- e.g. T1078
        assets_at_risk TEXT, -- Comma separated list of assets
        feature_contributions TEXT, -- JSON: {time: 0.2, volume: 0.8}
        graph_data TEXT, -- JSON: {nodes: [], links: []} for Lateral Map
        status TEXT DEFAULT 'NEW', -- NEW, DISMISSED, ESCALATED, WHITELISTED
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(log_id) REFERENCES logs(id)
    )
    ''')
    
    conn.commit()
    conn.close()
    print("Database initialized.")

if __name__ == "__main__":
    init_db()
