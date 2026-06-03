import os
import sqlite3
import uuid
from datetime import datetime
from dotenv import load_dotenv
from supabase import create_client, Client

# Load environment variables from .env file
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Check if Supabase keys are valid and not default placeholders
is_supabase_valid = False
if SUPABASE_URL and SUPABASE_KEY:
    if "your-project-id" not in SUPABASE_URL and "your-supabase-anon-key" not in SUPABASE_KEY:
        is_supabase_valid = True

supabase = None
db_mode = "SQLite"

# Local SQLite DB configuration
SQLITE_DB_PATH = os.path.join(os.path.dirname(__file__), "bionova_local.db")

def init_sqlite_db():
    """Initializes the local SQLite database table if it doesn't exist."""
    conn = sqlite3.connect(SQLITE_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS molecules (
            id TEXT PRIMARY KEY,
            project_name TEXT,
            smiles TEXT NOT NULL,
            molecular_weight REAL NOT NULL,
            logp REAL NOT NULL,
            h_donors INTEGER NOT NULL,
            h_acceptors INTEGER NOT NULL,
            tpsa REAL NOT NULL,
            absorption REAL NOT NULL,
            distribution REAL NOT NULL,
            metabolism REAL NOT NULL,
            excretion REAL NOT NULL,
            toxicity REAL NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    
    # Safely try to add the column if the table already exists from an older version
    try:
        cursor.execute("ALTER TABLE molecules ADD COLUMN project_name TEXT")
    except sqlite3.OperationalError:
        pass # Column likely already exists

    conn.commit()
    conn.close()

# Always initialize SQLite just in case
try:
    init_sqlite_db()
except Exception as e:
    print(f"Error initializing SQLite local database: {e}")

# Initialize Supabase if configuration is valid
if is_supabase_valid:
    try:
        supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
        print("Successfully connected to Supabase Client.")
        db_mode = "Supabase"
    except Exception as e:
        print(f"Error initializing Supabase client: {e}")
        print("Falling back to local SQLite database.")
        db_mode = "SQLite"
else:
    print("Supabase credentials not configured or placeholder detected. Using SQLite for local-first testing.")
    db_mode = "SQLite"

def save_molecule(data: dict) -> tuple[dict, str]:
    """
    Saves a molecule prediction to either Supabase or SQLite, based on config.
    Returns (updated_data_dict, db_status_message).
    """
    # 1. Try Supabase if active
    if db_mode == "Supabase" and supabase is not None:
        try:
            db_res = supabase.table("molecules").insert(data).execute()
            if db_res.data and len(db_res.data) > 0:
                res_data = db_res.data[0]
                return {
                    **data,
                    "id": res_data.get("id"),
                    "created_at": res_data.get("created_at")
                }, "Saved to Supabase Cloud"
            else:
                print("Supabase insert did not return data. Attempting local SQLite fallback.")
        except Exception as e:
            print(f"Supabase Database Error: {e}. Trying SQLite fallback.")

    # 2. Local SQLite Fallback
    try:
        conn = sqlite3.connect(SQLITE_DB_PATH)
        cursor = conn.cursor()
        
        mol_id = str(uuid.uuid4())
        created_at = datetime.utcnow().isoformat() + "Z"
        
        cursor.execute("""
            INSERT INTO molecules (
                id, project_name, smiles, molecular_weight, logp, h_donors, h_acceptors, tpsa, 
                absorption, distribution, metabolism, excretion, toxicity, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            mol_id, data.get("project_name"), data["smiles"], data["molecular_weight"], data["logp"], 
            data["h_donors"], data["h_acceptors"], data["tpsa"], 
            data["absorption"], data["distribution"], data["metabolism"], 
            data["excretion"], data["toxicity"], created_at
        ))
        conn.commit()
        conn.close()
        
        return {
            **data,
            "id": mol_id,
            "created_at": created_at
        }, f"Saved to SQLite (Local DB Mode)"
    except Exception as e:
        print(f"Local SQLite Insert Error: {e}")
        return data, f"Database Error: {str(e)}"

def get_molecule_history(limit: int = 10) -> list:
    """
    Retrieves the most recent ADMET prediction results from Supabase or SQLite fallback.
    """
    if db_mode == "Supabase" and supabase is not None:
        try:
            response = supabase.table("molecules")\
                .select("*")\
                .order("created_at", descending=True)\
                .limit(limit)\
                .execute()
            return response.data
        except Exception as e:
            print(f"Supabase Query Error: {e}. Querying SQLite local database instead.")

    # SQLite fallback
    try:
        conn = sqlite3.connect(SQLITE_DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("""
            SELECT * FROM molecules ORDER BY created_at DESC LIMIT ?
        """, (limit,))
        rows = cursor.fetchall()
        conn.close()
        
        history_list = []
        for row in rows:
            history_list.append({
                "id": row["id"],
                "smiles": row["smiles"],
                "molecular_weight": row["molecular_weight"],
                "logp": row["logp"],
                "h_donors": row["h_donors"],
                "h_acceptors": row["h_acceptors"],
                "tpsa": row["tpsa"],
                "absorption": row["absorption"],
                "distribution": row["distribution"],
                "metabolism": row["metabolism"],
                "excretion": row["excretion"],
                "toxicity": row["toxicity"],
                "created_at": row["created_at"]
            })
        return history_list
    except Exception as e:
        print(f"Local SQLite Fetch Error: {e}")
        return []
