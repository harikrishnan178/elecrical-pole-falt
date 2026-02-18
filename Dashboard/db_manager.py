import sqlite3
import datetime

DB_FILE = "pole_data.db"

def get_connection():
    # Increase timeout to wait for lock to release
    return sqlite3.connect(DB_FILE, check_same_thread=False, timeout=30)

def init_db():
    conn = get_connection()
    # Enable Write-Ahead Logging (WAL) for better concurrency
    conn.execute('PRAGMA journal_mode=WAL;')
    c = conn.cursor()
    
    c.execute('''
        CREATE TABLE IF NOT EXISTS poles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            region TEXT,
            area TEXT,
            pole_id TEXT,
            voltage REAL,
            current REAL,
            status TEXT, -- 'Green', 'Red'
            lat REAL,
            lon REAL,
            last_updated DATETIME
        )
    ''')
    
    # Check if we have the full dataset (approx 64 poles)
    # If not, we might want to wipe and re-seed or just add missing.
    # For simplicity in this overhaul, let's check count.
    c.execute('SELECT count(*) FROM poles')
    count = c.fetchone()[0]
    if count < 64:
        seed_data(conn)
        
    conn.commit()
    conn.close()

def seed_data(conn):
    c = conn.cursor()
    now = datetime.datetime.now()
    
    # Define Regions and Base Coordinates (approximate)
    regions = {
        "Chennai": (13.0827, 80.2707),
        "Kancheepuram": (12.8342, 79.7036),
        "Madurai": (9.9252, 78.1198),
        "Coimbatore": (11.0168, 76.9558)
    }
    
    poles_to_insert = []
    
    for r_name, (lat_base, lon_base) in regions.items():
        for z in range(1, 5): # 4 Zones
            zone_name = f"Zone {z}"
            for p in range(1, 5): # 4 Poles
                pole_id = f"Pole_{r_name[:3].upper()}_{z}_{p}"
                
                # Slight coord offset for realism
                lat = lat_base + (z * 0.01) + (p * 0.001)
                lon = lon_base + (z * 0.01) + (p * 0.001)
                
                # Voltage/Current variance
                volt = 230.0 + (z * 0.5)
                curr = 10.0 + (p * 0.2)
                
                poles_to_insert.append((r_name, zone_name, pole_id, volt, curr, 'Green', lat, lon, now))

    for p in poles_to_insert:
        # Check existence to prevent dupes
        c.execute('SELECT count(*) FROM poles WHERE pole_id = ?', (p[2],))
        if c.fetchone()[0] == 0:
            c.execute('''
                INSERT INTO poles (region, area, pole_id, voltage, current, status, lat, lon, last_updated)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', p)
            print(f"Added {p[2]}")
            
    print("Database seeding check complete.")

def get_all_poles():
    conn = get_connection()
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute('SELECT * FROM poles')
    rows = c.fetchall()
    conn.close()
    return rows

def get_poles_by_status(status):
    conn = get_connection()
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute('SELECT * FROM poles WHERE status = ?', (status,))
    rows = c.fetchall()
    conn.close()
    return rows

def get_unique_regions():
    conn = get_connection()
    c = conn.cursor()
    c.execute('SELECT DISTINCT region FROM poles')
    rows = [row[0] for row in c.fetchall()]
    conn.close()
    return rows

def get_zones_by_region(region):
    conn = get_connection()
    c = conn.cursor()
    c.execute('SELECT DISTINCT area FROM poles WHERE region = ?', (region,))
    rows = [row[0] for row in c.fetchall()]
    conn.close()
    return rows

def get_poles_by_region_and_zone(region, zone):
    conn = get_connection()
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute('SELECT * FROM poles WHERE region = ? AND area = ?', (region, zone))
    rows = c.fetchall()
    conn.close()
    return rows

def update_pole_status(pole_id, status):
    conn = get_connection()
    c = conn.cursor()
    now = datetime.datetime.now()
    c.execute('''
        UPDATE poles 
        SET status = ?, last_updated = ? 
        WHERE pole_id = ?
    ''', (status, now, pole_id))
    conn.commit()
    conn.close()

def update_pole_sensors(pole_id, voltage, current):
    conn = get_connection()
    c = conn.cursor()
    now = datetime.datetime.now()
    c.execute('''
        UPDATE poles 
        SET voltage = ?, current = ?, last_updated = ? 
        WHERE pole_id = ?
    ''', (voltage, current, now, pole_id))
    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
