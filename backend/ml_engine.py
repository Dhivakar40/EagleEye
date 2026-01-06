import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
import joblib
import sqlite3
import os

DB_PATH = "sentinel.db"
MODEL_PATH = "model.joblib"

class SentinelML:
    def __init__(self):
        self.model = None
        self.pipeline = None
        self.load_model()
        
    def get_db_connection(self):
        return sqlite3.connect(DB_PATH)

    def load_data(self, limit_days=7):
        """Load logs for training (baseline)."""
        conn = self.get_db_connection()
        # Load everything
        df = pd.read_sql("SELECT l.*, u.role FROM logs l JOIN users u ON l.username = u.username", conn)
        conn.close()
        
        df['timestamp'] = pd.to_datetime(df['timestamp'])
        return df

    def train(self):
        print("Training Sentinel ML Model...")
        df = self.load_data()
        
        # Split: Train on first 7 days
        start_date = df['timestamp'].min()
        train_cutoff = start_date + pd.Timedelta(days=7)
        
        train_df = df[df['timestamp'] < train_cutoff].copy()
        print(f"Training on {len(train_df)} records (First 7 days).")
        
        # Feature Engineering (Inlined)
        train_df['hour'] = train_df['timestamp'].dt.hour
        train_df['day_of_week'] = train_df['timestamp'].dt.dayofweek
        train_df['is_weekend'] = (train_df['day_of_week'] >= 5).astype(int)
        
        role_vol_mean = train_df[train_df['volume_mb'] > 0].groupby('role')['volume_mb'].transform('mean').fillna(0)
        train_df['vol_deviation'] = train_df['volume_mb'] - role_vol_mean
        
        features = ['hour', 'volume_mb', 'is_weekend', 'vol_deviation']
        
        # Simple pipeline
        self.pipeline = ColumnTransformer(
            transformers=[
                ('num', StandardScaler(), features),
                ('cat', OneHotEncoder(handle_unknown='ignore'), ['role', 'event_type'])
            ]
        )
        
        X = self.pipeline.fit_transform(train_df)
        
        # Isolation Forest
        self.model = IsolationForest(n_estimators=100, contamination=0.01, random_state=42, n_jobs=-1)
        self.model.fit(X)
        
        joblib.dump({'model': self.model, 'pipeline': self.pipeline}, MODEL_PATH)
        print("Model trained and saved.")

    def load_model(self):
        if os.path.exists(MODEL_PATH):
            loaded = joblib.load(MODEL_PATH)
            self.model = loaded['model']
            self.pipeline = loaded['pipeline']
        else:
            print("No model found. Please train first.")

    def predict_all(self):
        """Run prediction on ALL data (including test set) to find anomalies."""
        if not self.model:
            print("Model not loaded.")
            return

        df = self.load_data().copy()
        
        # Feature Engineering (Inlined)
        df['hour'] = df['timestamp'].dt.hour
        df['day_of_week'] = df['timestamp'].dt.dayofweek
        df['is_weekend'] = (df['day_of_week'] >= 5).astype(int)
        
        role_vol_mean = df[df['volume_mb'] > 0].groupby('role')['volume_mb'].transform('mean').fillna(0)
        df['vol_deviation'] = df['volume_mb'] - role_vol_mean
        
        X = self.pipeline.transform(df)
        scores = self.model.decision_function(X)
        anomalies = self.model.predict(X)
        
        df['score'] = scores
        df['anomaly'] = anomalies
        
        # Save anomalies to DB
        self.save_anomalies(df[df['anomaly'] == -1])
        
        return df

    def save_anomalies(self, df_anomalies):
        conn = self.get_db_connection()
        print(f"Found {len(df_anomalies)} anomalies.")
        
        conn.execute("DELETE FROM anomalies")
        
        for idx, row in df_anomalies.iterrows():
            raw_score = row['score']
            risk_score = min(100, max(0, (0.2 - raw_score) * 200)) # Heuristic scaling
            
            description = f"Anomaly detected. Type: {row['event_type']}. Vol: {row['volume_mb']:.1f}MB."
            mitre_id = "T1204" # Default: User Execution
            assets_at_risk = "Workstation"
            feature_contributions = '{"Activity Time": 0.1, "Volume": 0.1, "Peer Group": 0.1}' # Default
            graph_data = None
            
            # Enrich description and map to MITRE ATT&CK & Blast Radius
            if row['volume_mb'] > 1000:
                description = "High Volume Data Exfiltration"
                mitre_id = "T1048" # Exfiltration Over Alternative Protocol
                assets_at_risk = "Customer DB, Trade Secrets"
                risk_score = max(risk_score, 85) # Force high risk
                feature_contributions = '{"Volume": 0.9, "Activity Time": 0.1}'
                
            elif row['hour'] < 6:
                description = "Unusual Activity Time (Off-hours)"
                mitre_id = "T1078" # Valid Accounts
                assets_at_risk = "Internal Network"
                feature_contributions = '{"Activity Time": 0.85, "Volume": 0.15}'
                
            elif row['event_type'] == "APP_USAGE" and row['role'] == "HR":
                 description = "Suspicious Admin Tool Usage"
                 mitre_id = "T1098" # Account Manipulation
                 assets_at_risk = "Active Directory, Payroll System"
                 feature_contributions = '{"Peer Group": 0.8, "App Usage": 0.2}'
                 
            # New Advanced Red Flags Detection Logic
            
            if "Sensitive Finance Folders" in str(row.get('details', '')): # Inferred context
                 description = "Sensitive Folder Discovery"
                 mitre_id = "T1083" # File and Directory Discovery
                 assets_at_risk = "Q4 Strategy, Payroll Data"
                 risk_score = 90
                 feature_contributions = '{"File Path": 0.9, "User Role": 0.1}'
                 
            elif "Remote Login to" in str(row.get('details', '')):
                 description = "Lateral Movement Pattern"
                 mitre_id = "T1021" # Remote Services
                 assets_at_risk = "Production Servers, Database Clusters"
                 risk_score = 95
                 feature_contributions = '{"Sequence": 0.7, "Unique IPs": 0.3}'
                 
                 # Generate Star Graph JSON for UI
                 # Central Node: Attacker. Leaf Nodes: Victims
                 target_ips = ["192.168.1.55", "192.168.1.56", "192.168.1.57", "10.0.0.5"]
                 nodes = [{"id": row['username'], "type": "attacker"}]
                 links = []
                 for ip in target_ips:
                     nodes.append({"id": ip, "type": "target"})
                     links.append({"source": row['username'], "target": ip})
                 import json
                 graph_data = json.dumps({"nodes": nodes, "links": links})
                 
            elif "Write to Removable Media" in str(row.get('details', '')):
                 description = "Exfiltration via Physical Media"
                 mitre_id = "T1052" # Exfiltration Over Physical Medium
                 assets_at_risk = "Employee Records (Full Dump)"
                 risk_score = 100
                 feature_contributions = '{"Sequence": 0.8, "Volume": 0.2}'
                 
            elif "sudo command" in str(row.get('details', '')):
                 description = "Privilege Escalation Attempt"
                 mitre_id = "T1068" # Exploitation for Privilege Escalation
                 assets_at_risk = "Root Access, System Configuration"
                 risk_score = 88
                 feature_contributions = '{"Command Frequency": 0.7, "Error Rate": 0.3}'

            conn.execute('''
                INSERT INTO anomalies (log_id, risk_score, description, mitre_id, assets_at_risk, feature_contributions, graph_data, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (row['id'], risk_score, description, mitre_id, assets_at_risk, feature_contributions, graph_data, row['timestamp'].isoformat()))
            
        conn.commit()
        conn.close()

if __name__ == "__main__":
    ml = SentinelML()
    if not os.path.exists(MODEL_PATH):
        ml.train()
    ml.predict_all()
