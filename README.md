# 🧬 BioNova ADMET

[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![RDKit](https://img.shields.io/badge/RDKit-2023.3-blue?style=for-the-badge&logo=python&logoColor=white)](https://www.rdkit.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Gemini](https://img.shields.io/badge/Gemini%20AI-Flash-4285F4?style=for-the-badge&logo=google-gemini&logoColor=white)](https://deepmind.google/technologies/gemini/)

BioNova ADMET is a local-first, premium biotech SaaS platform designed for early-stage drug discovery. It integrates **Graph Neural Network (GNN) ADMET prediction simulation**, **RDKit-based physicochemical screening**, **target protein docking simulation**, and **Gemini-powered Structure-Activity Relationship (SAR) expert feedback** into a unified, responsive dashboard.

---

## 🗺️ System Architecture

The following diagram illustrates how the frontend, backend, and external APIs communicate:

```mermaid
graph TD
    subgraph Frontend [Next.js Dashboard Client]
        UI[Interactive UI & Charts]
        Chat[Gemini Chat UI]
        Batch[Batch Predict UI]
    end

    subgraph Backend [FastAPI Application]
        API[FastAPI Router]
        RDKit[RDKit Calculator]
        GNN[GNN ADMET Simulator]
        Docking[Protein Docking Simulator]
        DB_Adapter[Dual DB Adapter]
    end

    subgraph External APIs & Services
        PubChem[PubChem REST API]
        Gemini[Gemini API: gemini-2.5-flash]
        Supabase[Supabase Cloud PostgreSQL]
    end

    subgraph Local Storage
        SQLite[Local SQLite DB]
    end

    UI -->|JSON Request| API
    Chat -->|Query + History| API
    Batch -->|Batch Smiles| API
    
    API --> RDKit
    API --> GNN
    API --> Docking
    API --> DB_Adapter

    API -->|Fetch structure| PubChem
    API -->|Generate SAR tips| Gemini

    DB_Adapter -->|Try cloud insert| Supabase
    DB_Adapter -->|Local fallback| SQLite
```

---

## ✨ Key Features

- **Physicochemical Screening (RDKit)**: Computes Molecular Weight (MW), Lipophilicity ($\log P$), Hydrogen Bond Donors/Acceptors, and Topological Polar Surface Area (TPSA) to evaluate Lipinski's Rule of 5.
- **2D Structure Rendering**: Dynamically renders transparent, dark-theme molecular SVG structures directly from SMILES strings using RDKit's rendering pipeline.
- **Simulated GNN ADMET Predictions**: Simulates a 5-task GNN pipeline returning risk percentages for:
  - **A**bsorption (Human Intestinal Absorption)
  - **D**istribution (Blood-Brain Barrier penetration)
  - **M**etabolism (CYP3A4 inhibition likelihood)
  - **E**xcretion (Renal clearance half-life prediction)
  - **T**oxicity (hERG toxicity channel blockade likelihood)
- **Target Protein Docking & Interaction Simulation**: Analyzes target protein binding affinities ($\Delta G$ in kcal/mol), binding probabilities, and maps active-site residues using uploaded PDB files, FASTA sequences, or text identifiers.
- **PubChem REST API Integration**: Search and import molecular structures directly from PubChem using common names (e.g., `aspirin`, `caffeine`) or Compound IDs (CIDs).
- **Gemini-Powered SAR Assistant**: An interactive chat interface powered by `gemini-2.5-flash` providing expert chemical modifications, bioisosteric replacement plans, and metabolic blocking strategies based on current molecular predictions. If the Gemini API key is missing, it falls back to a custom local rules-based engine.
- **Dual-Mode Database Adapter**: Save and track prediction history with auto-fallback. If Supabase cloud credentials are not supplied, the backend seamlessly writes to local SQLite (`bionova_local.db`).

---

## 🛠️ Tech Stack

### Backend
- **Framework**: FastAPI (Python 3.10+)
- **Chemistry Engine**: RDKit
- **Database Adapters**: Supabase Python client & standard library `sqlite3`
- **GenAI Engine**: `google-genai` Python SDK
- **Server**: Uvicorn

### Frontend
- **Framework**: Next.js 14 (TypeScript App Router)
- **Styling**: Tailwind CSS & Vanilla CSS
- **Animations**: Framer Motion
- **Data Visualization**: Recharts (for radar/bar charts of ADMET properties)
- **Icons**: Lucide React

---

## ⚙️ Setup & Installation

### Prerequisites
- Python 3.10 or higher installed
- Node.js 18.x or higher and npm installed

### 1. Database Setup

#### SQLite (Local)
No setup is required. The backend will automatically create and initialize the local SQLite database file `backend/bionova_local.db` if Supabase environment variables are not configured.

#### Supabase (Cloud - Optional)
If you wish to run with Supabase:
1. Create a new project in your [Supabase Dashboard](https://supabase.com/).
2. Open the SQL Editor and run the queries defined in the schema file: [database/schema.sql](./database/schema.sql).
3. Copy your project API URL and public anon key to configure your backend env.

### 2. Backend Setup
1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows, use venv\Scripts\activate
   ```
3. Install required packages:
   ```bash
   pip install -r requirements.txt
   ```
4. Create your `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
5. Configure the `.env` file:
   ```env
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_KEY=your-supabase-anon-key
   GEMINI_API_KEY=your-gemini-api-key # Optional but recommended for advanced SAR tips
   ```
6. Start the FastAPI development server:
   ```bash
   python main.py
   ```
   The backend will be running at [http://localhost:8001](http://localhost:8001).

### 3. Frontend Setup
1. Navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Create your `.env.local` file:
   ```bash
   cp .env.example .env.local
   ```
4. Confirm your backend endpoint in `.env.local`:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8001
   ```
5. Spin up the Next.js dev server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser to access the dashboard.

---

## 💡 Quick Usage Guide

1. **Importing Structures**: Type a common compound name (e.g. `metformin`) in the PubChem Search box and click **Import**.
2. **Target Protein Binding**: Input a target protein name or sequence under **Target Protein Analysis**, or drop a `.pdb` / `.fasta` file.
3. **Execute Prediction**: Press **Run Prediction Pipeline** to calculate RDKit properties, render the 2D molecule, run the ADMET simulator, and compute docking interaction.
4. **Analyzing Results**: Hover over the radar chart and bar graphs to inspect the ADMET risk distributions. Review Lipinski's Rule compliance indicators.
5. **Batch Processing**: Navigate to the **Batch Upload** tab to input a list of comma-separated SMILES for simultaneous processing.
6. **Chatting with BioNova AI**: Navigate to the chat panel to ask questions like:
   - *"How can I lower the logP of this compound?"*
   - *"What are some bioisosteres for the ester group in this molecule?"*
   - *"Why is the toxicity risk flagged, and how do I reduce it?"*

---

## 📂 Project Directory Structure

```text
├── backend/
│   ├── bionova_local.db     # SQLite local database (created at runtime)
│   ├── database.py          # Database adapters & routing logic (SQLite/Supabase)
│   ├── main.py              # FastAPI server, endpoints, GNN & docking simulators
│   ├── requirements.txt     # Python backend dependencies
│   └── .env                 # Backend config (Supabase keys, Gemini Key)
├── database/
│   └── schema.sql           # SQL definition schema for Supabase setup
├── frontend/
│   ├── app/                 # Next.js App Router folders
│   │   ├── dashboard/       # Core Biotech Dashboard
│   │   │   └── page.tsx     # Dashboard layout, state, chart components, chat, batch view
│   │   └── globals.css      # Core styles & Tailwind utilities
│   ├── package.json         # Node.js dependencies & run scripts
│   ├── tailwind.config.js   # Tailwind layout details
│   └── tsconfig.json        # TypeScript configuration
└── README.md                # Project documentation
```
