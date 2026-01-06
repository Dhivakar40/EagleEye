import sqlite3
import random
from faker import Faker
from datetime import datetime, timedelta
import pandas as pd
import os

# Configuration
NUM_USERS = 50
DAYS_HISTORY = 14
DB_PATH = "sentinel.db"
fake = Faker()

# Roles and Profiles
ROLES = {
    "IT": {"hours": (0, 24), "apps": ["admin_tool", "server_ssh", "network_monitor"], "avg_vol": 500},
    "Finance": {"hours": (8, 18), "apps": ["excel", "payroll_system", "finance_portal"], "avg_vol": 50},
    "HR": {"hours": (9, 17), "apps": ["hrms", "outlook", "word"], "avg_vol": 20},
}

def get_db_connection():
    return sqlite3.connect(DB_PATH)

def create_users(conn):
    users = []
    cursor = conn.cursor()
    # Check if users exist
    cursor.execute("SELECT count(*) FROM users")
    if cursor.fetchone()[0] > 0:
        print("Users already exist. Skipping creation.")
        cursor.execute("SELECT username, role, email, ip_address FROM users")
        return [dict(zip(["username", "role", "email", "ip_address"], row)) for row in cursor.fetchall()]

    print(f"Creating {NUM_USERS} users...")
    for _ in range(NUM_USERS):
        role = random.choices(list(ROLES.keys()), weights=[10, 20, 20])[0]
        username = fake.user_name()
        user = {
            "username": username,
            "role": role,
            "email": f"{username}@sentinel.corp",
            "ip_address": fake.ipv4_private()
        }
        users.append(user)
        cursor.execute(
            "INSERT INTO users (username, role, email, ip_address) VALUES (?, ?, ?, ?)",
            (user["username"], user["role"], user["email"], user["ip_address"])
        )
    conn.commit()
    return users

def generate_activity(conn, users, start_date):
    cursor = conn.cursor()
    logs = []
    
    print(f"Generating logs for {DAYS_HISTORY} days from {start_date}...")
    
    for day in range(DAYS_HISTORY):
        current_date = start_date + timedelta(days=day)
        is_weekend = current_date.weekday() >= 5
        
        for user in users:
            profile = ROLES[user["role"]]
            
            # Skip some users on weekends, randomly
            if is_weekend and random.random() > 0.1:
                continue
                
            # Randomize start/end times within role hours
            if user["role"] == "IT":
                start_hour = random.randint(0, 23)
                duration = random.randint(1, 12)
            else:
                start_hour = max(0, int(random.gauss(profile["hours"][0], 1)))
                end_hour = min(23, int(random.gauss(profile["hours"][1], 1)))
                if start_hour >= end_hour: continue
                
            # Login Event
            login_time = current_date.replace(hour=start_hour, minute=random.randint(0, 59))
            cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                           (login_time, user["username"], "AUTH_LOGIN", "Successful Login", user["ip_address"], 0))
            
            # Application/File Events during the day
            num_events = random.randint(5, 20)
            for _ in range(num_events):
                event_time = login_time + timedelta(minutes=random.randint(1, 480))
                event_type = random.choice(["FILE_ACCESS", "NETWORK_TRANSFER", "APP_USAGE"])
                details = random.choice(profile["apps"])
                volume = 0
                
                if event_type == "NETWORK_TRANSFER":
                    volume = max(0, random.gauss(profile["avg_vol"], profile["avg_vol"]*0.5))
                    details = f"Transfer to {fake.domain_name()}"
                elif event_type == "FILE_ACCESS":
                    details = f"Accessed {fake.file_path(depth=2, extension='docx')}"
                
                cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                               (event_time, user["username"], event_type, details, user["ip_address"], volume))
            
            # Logout Event
            logout_time = login_time + timedelta(hours=9) # approx
            cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                           (logout_time, user["username"], "AUTH_LOGOUT", "User Logout", user["ip_address"], 0))

    conn.commit()
    print("Normal activity generated.")

def inject_threats(conn, users, start_date):
    cursor = conn.cursor()
    print("Injecting threat scenarios...")
    
    # 1. The Data Exfiltrator (High Volume)
    # Pick a random HR or Finance user (Low volume profile)
    victim = next(u for u in users if u["role"] in ["HR", "Finance"])
    threat_day = start_date + timedelta(days=DAYS_HISTORY - 2) # Recent event
    threat_time = threat_day.replace(hour=14, minute=30)
    
    print(f"Injector: {victim['username']} ({victim['role']}) performing 5GB download on {threat_time}")
    
    cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                   (threat_time, victim["username"], "NETWORK_TRANSFER", "Massive Data Download to external IP", victim["ip_address"], 5120)) # 5GB
    
    # 2. The Midnight Login (Time Anomaly)
    # Pick a Finance user
    victim2 = next(u for u in users if u["role"] == "Finance" and u["username"] != victim["username"])
    threat_day2 = start_date + timedelta(days=DAYS_HISTORY - 1)
    threat_time2 = threat_day2.replace(hour=3, minute=15) # 3 AM
    
    print(f"Injector: {victim2['username']} ({victim2['role']}) logging in at 3 AM on {threat_time2}")
    
    cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                   (threat_time2, victim2["username"], "AUTH_LOGIN", "Suspicious Late Night Login", "192.168.1.100", 0))

    # 4. Sensitive Folder Discovery (Contextual Anomaly)
    # Marketing user accessing Finance/Strategy folders
    victim4 = next(u for u in users if u["role"] not in ["Finance", "IT"])
    threat_day4 = start_date + timedelta(days=DAYS_HISTORY - 1)
    threat_time4 = threat_day4.replace(hour=10, minute=15)
    
    print(f"Injector: {victim4['username']} ({victim4['role']}) accessing Sensitive Finance Folders on {threat_time4}")
    
    sensitive_folders = ["\\\\Server\\Finance_Payroll", "\\\\Server\\Q4_Strategy_Confidential"]
    for folder in sensitive_folders:
        threat_time4 += timedelta(minutes=2)
        cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                       (threat_time4, victim4["username"], "FILE_ACCESS", f"Read Access to {folder}", victim4["ip_address"], 0))

    # 5. Lateral Movement (Spatial Anomaly)
    # Admin user logging into multiple workstations in short window
    victim5 = next(u for u in users if u["role"] == "IT") # Attackers often compromise Admin accounts
    threat_day5 = start_date + timedelta(days=DAYS_HISTORY - 1)
    threat_time5 = threat_day5.replace(hour=14, minute=0)
    
    print(f"Injector: {victim5['username']} ({victim5['role']}) performing Lateral Movement on {threat_time5}")
    
    target_ips = ["192.168.1.55", "192.168.1.56", "192.168.1.57", "10.0.0.5"]
    for i, ip in enumerate(target_ips):
        t = threat_time5 + timedelta(minutes=i*2) # 2 mins apart
        cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                       (t, victim5["username"], "AUTH_LOGIN", f"Remote Login to {ip}", ip, 0))

    # 6. Exfiltration via USB (Sequence Anomaly)
    # Read sensitive file -> Write to USB
    victim6 = next(u for u in users if u["role"] == "HR")
    threat_day6 = start_date + timedelta(days=DAYS_HISTORY - 2)
    threat_time6 = threat_day6.replace(hour=16, minute=45)
    
    print(f"Injector: {victim6['username']} ({victim6['role']}) copying data to USB on {threat_time6}")
    
    # Step 1: Read
    cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                   (threat_time6, victim6["username"], "FILE_ACCESS", "Read Employee_DB_Full_Dump.csv", victim6["ip_address"], 0))
    
    # Step 2: Write to USB (3 mins later)
    threat_time6 += timedelta(minutes=3)
    cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                   (threat_time6, victim6["username"], "FILE_ACCESS", "Write to Removable Media (E:)", victim6["ip_address"], 150))

    # 7. Privilege Escalation (Pattern Anomaly)
    # Failed sudo x5 -> Success
    victim7 = next(u for u in users if u["role"] != "IT")
    threat_day7 = start_date + timedelta(days=DAYS_HISTORY - 3)
    threat_time7 = threat_day7.replace(hour=9, minute=0)
    
    print(f"Injector: {victim7['username']} ({victim7['role']}) attempting PrivEsc on {threat_time7}")
    
    for i in range(5):
        t = threat_time7 + timedelta(seconds=i*30)
        cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                       (t, victim7["username"], "APP_USAGE", "sudo command failed (incorrrect password)", victim7["ip_address"], 0))
        
    # Success
    threat_time7 += timedelta(seconds=180)
    cursor.execute("INSERT INTO logs (timestamp, username, event_type, details, source_ip, volume_mb) VALUES (?, ?, ?, ?, ?, ?)",
                   (threat_time7, victim7["username"], "APP_USAGE", "sudo command execution successful (root)", victim7["ip_address"], 0))

    conn.commit()
    print("Threats injected.")

if __name__ == "__main__":
    if not os.path.exists(DB_PATH):
        print(f"Error: {DB_PATH} not found. Run backend/database.py first.")
    else:
        conn = get_db_connection()
        users = create_users(conn)
        start_date = datetime.now() - timedelta(days=DAYS_HISTORY)
        generate_activity(conn, users, start_date)
        inject_threats(conn, users, start_date)
        conn.close()
