import streamlit as st
import pandas as pd
import time
import db_manager
import hardware_bridge
import logger
import auth

# Page Config
st.set_page_config(page_title="Fault Detection Dashboard", layout="wide")

# Initialize DB
db_manager.init_db()

# Start Hardware Bridge
if 'bridge_started' not in st.session_state:
    hardware_bridge.start_background_thread()
    st.session_state['bridge_started'] = True

# Authentication
if not auth.check_password():
    st.stop()

# --- Sidebar Navigation ---
st.sidebar.title("Navigation")
page = st.sidebar.radio("Go to", ["Dashboard", "Folder Navigation", "Database", "History"])

# --- Helper Functions ---
def display_pole_card(pole):
    """Displays a single pole card."""
    status_color = "red" if pole['status'] == 'Red' else "green"
    
    with st.container():
        st.markdown(f"""
        <div style="border: 2px solid {status_color}; padding: 10px; border-radius: 5px; margin-bottom: 10px;">
            <h3>{pole['pole_id']}</h3>
            <p>Region: {pole['region']} | Zone: {pole['area']}</p>
            <p>Status: <strong style="color: {status_color}">{pole['status']}</strong></p>
            <p>Voltage: {pole['voltage']:.1f} V | Current: {pole['current']:.1f} A</p>
        </div>
        """, unsafe_allow_html=True)
        
        col1, col2, col3 = st.columns([1, 1, 2])
        
        with col1:
            maps_url = f"https://www.google.com/maps/search/?api=1&query={pole['lat']},{pole['lon']}"
            st.link_button("📍 Location", maps_url)
            
        if pole['status'] == 'Red':
            with col2:
                lineman = st.selectbox(f"Assign ({pole['pole_id']})", ["User A", "User B", "User C"], key=f"assign_{pole['id']}")
                if st.button(f"Assign", key=f"btn_assign_{pole['id']}"):
                    logger.log_event(pole['pole_id'], "ASSIGNMENT", f"Assigned to {lineman}")
                    st.success(f"Assigned to {lineman}")

            with col3:
                if st.button(f"Mark Rectified", key=f"btn_rectify_{pole['id']}"):
                    db_manager.update_pole_status(pole['pole_id'], "Green")
                    logger.log_event(pole['pole_id'], "RECTIFIED", "Fault cleared by admin")
                    st.rerun()

# --- Page: Dashboard (Critical Faults) ---
if page == "Dashboard":
    st.title("🔴 Critical Faults Dashboard")
    st.markdown("This view shows **ONLY** active faults. Rectified poles will move to 'Folder Navigation'.")
    
    if st.button("Refresh Data"):
        st.rerun()
        
    red_poles = db_manager.get_poles_by_status('Red')
    
    if not red_poles:
        st.success("✅ No critical faults detected. System Status: Normal.")
    else:
        for pole in red_poles:
            display_pole_card(pole)

# --- Page: Folder Navigation ---
elif page == "Folder Navigation":
    st.title("📂 Folder Navigation")
    
    # State management for specialized folder navigation
    if 'folder_path' not in st.session_state:
        st.session_state['folder_path'] = [] # [] = Home, ['Chennai'] = Region, ['Chennai', 'Zone 1'] = Zone

    # Breadcrumb / Back Button
    if st.session_state['folder_path']:
        if st.button("⬅️ Back"):
            st.session_state['folder_path'].pop()
            st.rerun()
        st.write(f"Current Path: **{' > '.join(st.session_state['folder_path'])}**")
    else:
        st.write("Current Path: **Home**")

    # View Logic based on depth
    path_len = len(st.session_state['folder_path'])
    
    if path_len == 0:
        # Level 0: Regions
        st.subheader("Select Region")
        regions = db_manager.get_unique_regions()
        cols = st.columns(4)
        for i, region in enumerate(regions):
            with cols[i % 4]:
                if st.button(f"📁 {region}", use_container_width=True):
                    st.session_state['folder_path'].append(region)
                    st.rerun()
                    
    elif path_len == 1:
        # Level 1: Zones
        current_region = st.session_state['folder_path'][0]
        st.subheader(f"Region: {current_region} > Select Zone")
        zones = db_manager.get_zones_by_region(current_region)
        cols = st.columns(4)
        for i, zone in enumerate(zones):
            with cols[i % 4]:
                if st.button(f"📂 {zone}", use_container_width=True):
                    st.session_state['folder_path'].append(zone)
                    st.rerun()
                    
    elif path_len == 2:
        # Level 2: Poles
        current_region = st.session_state['folder_path'][0]
        current_zone = st.session_state['folder_path'][1]
        st.subheader(f"{current_region} > {current_zone} > Poles")
        
        poles = db_manager.get_poles_by_region_and_zone(current_region, current_zone)
        # Convert to list and sort (Red first)
        poles_list = [dict(row) for row in poles]
        poles_list.sort(key=lambda x: (x['status'] != 'Red', x['pole_id']))
        
        for pole in poles_list:
            display_pole_card(pole)

# --- Page: Database ---
elif page == "Database":
    st.title("💾 Raw Database View")
    if st.button("Refresh DB"):
        st.rerun()
    poles = db_manager.get_all_poles()
    df = pd.DataFrame([dict(row) for row in poles])
    st.dataframe(df)

# --- Page: History ---
elif page == "History":
    st.title("📜 Fault History Log")
    try:
        df_log = pd.read_csv("fault_history.csv")
        st.dataframe(df_log)
    except FileNotFoundError:
        st.warning("No history log found yet.")
