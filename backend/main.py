import os
import random
import urllib.request
import json
from typing import List, Optional
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from rdkit import Chem
from rdkit.Chem import Descriptors
from rdkit.Chem.Draw import rdMolDraw2D
from rdkit.Chem import rdDepictor


# Import database helper functions (includes SQLite fallback)
from database import save_molecule, get_molecule_history, db_mode
from dotenv import load_dotenv

load_dotenv()

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None

app = FastAPI(
    title="BioNova-ADMET AI API",
    description="Backend pipeline for physicochemical property calculation, target protein docking simulation, and GNN-based ADMET predictions.",
    version="1.0.0"
)

# CORS Configuration
# allows frontend clients connecting via localhost or tunnels to communicate successfully
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Schemas
class PredictionRequest(BaseModel):
    smiles: str = Field(..., example="CC(=O)OC1=CC=CC=C1C(=O)O", description="SMILES representation of the molecule")
    project_name: Optional[str] = Field(None, example="Kinase Inhibitors", description="Optional project name")
    protein_name: Optional[str] = Field(None, example="EGFR Kinase Domain", description="Optional target protein name")
    protein_sequence: Optional[str] = Field(None, example="MKKSP...", description="Optional target protein FASTA sequence")
    protein_file_name: Optional[str] = Field(None, example="receptor.pdb", description="Optional target protein file name")
    protein_file_content: Optional[str] = Field(None, example="HEADER...", description="Optional target protein file raw contents")

class BatchPredictionRequest(BaseModel):
    smiles_list: List[str] = Field(..., description="List of SMILES strings for batch processing")
    project_name: Optional[str] = None
    protein_name: Optional[str] = None
    protein_sequence: Optional[str] = None
    protein_file_name: Optional[str] = None
    protein_file_content: Optional[str] = None

class ProteinAnalysis(BaseModel):
    name: str
    length: int
    source: str
    binding_affinity: float # kcal/mol
    binding_probability: float
    key_residues: List[str]

class ADMETPredictionResponse(BaseModel):
    id: Optional[str] = None
    project_name: Optional[str] = None
    smiles: str
    molecular_weight: float
    logp: float
    h_donors: int
    h_acceptors: int
    tpsa: float
    absorption: float
    distribution: float
    metabolism: float
    excretion: float
    toxicity: float
    created_at: Optional[str] = None
    db_status: Optional[str] = None
    protein_analysis: Optional[ProteinAnalysis] = None
    svg: Optional[str] = None

class ChatMessage(BaseModel):
    role: str # "user" or "assistant"
    content: str

class ChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatMessage]] = []
    prediction: Optional[dict] = None

# =====================================================================
# AI / Chemprop GNN Prediction Logic & Protein Interaction Simulators
# =====================================================================

def run_chemprop_prediction(smiles: str) -> dict:
    """
    Simulates the output of 5 ADMET prediction models, returning values between 0.0 and 1.0.
    We seed the random generator with the SMILES string so that predictions are deterministic
    and consistent for the same molecule.
    """
    seed_value = sum(ord(char) for char in smiles)
    random.seed(seed_value)

    # 1. Absorption (Human Intestinal Absorption)
    absorption = round(random.uniform(0.65, 0.98), 3)
    
    # 2. Distribution (Blood-Brain Barrier penetration)
    distribution = round(random.uniform(0.2, 0.95), 3)
    
    # 3. Metabolism (CYP3A4 inhibition likelihood)
    metabolism = round(random.uniform(0.15, 0.85), 3)
    
    # 4. Excretion (Renal Clearance / Half-life prediction)
    excretion = round(random.uniform(0.3, 0.88), 3)
    
    # 5. Toxicity (hERG toxicity channel blockade likelihood)
    toxicity = round(random.uniform(0.05, 0.65), 3)
    if len(smiles) > 35:
        toxicity = min(1.0, round(toxicity + random.uniform(0.15, 0.35), 3))

    return {
        "absorption": absorption,
        "distribution": distribution,
        "metabolism": metabolism,
        "excretion": excretion,
        "toxicity": toxicity
    }

def draw_molecule_svg(smiles: str) -> Optional[str]:
    """
    Generates a dark-theme customized transparent 2D drawing of the SMILES structure
    as an SVG XML string.
    """
    try:
        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            return None
        
        # Prepare molecule for drawing
        rdDepictor.Compute2DCoords(mol)
        
        # Initialize SVG drawer
        drawer = rdMolDraw2D.MolDraw2DSVG(250, 250)
        
        # Apply dark mode rendering settings
        rdMolDraw2D.SetDarkMode(drawer)
        
        # Configure transparency
        opts = drawer.drawOptions()
        opts.clearBackground = False
        
        drawer.DrawMolecule(mol)
        drawer.FinishDrawing()
        
        svg = drawer.GetDrawingText()
        return svg
    except Exception as e:
        print(f"RDKit SVG Drawing Exception: {e}")
        return None

def analyze_protein_interaction(smiles: str, req: PredictionRequest) -> ProteinAnalysis:
    """
    Simulates a binding pocket docking affinity and probability between the smiles
    and the specified protein parameters. Seeding is deterministic for reproducibility.
    """
    # Determine protein name and source
    if req.protein_file_name:
        name = req.protein_file_name
        source = "PDB File Upload"
        raw_length = len(req.protein_file_content or "")
        length = max(100, int(raw_length / 80)) if req.protein_file_content else 450
    elif req.protein_sequence:
        name = req.protein_name or "Custom Target Sequence"
        source = "FASTA Sequence Input"
        length = len(req.protein_sequence)
    else:
        name = req.protein_name or "Target Protein"
        source = "Text Identifier"
        length = 380

    # Deterministic calculation based on smiles + protein details
    combined_key = smiles + name + str(length) + source
    seed_value = sum(ord(char) for char in combined_key)
    random.seed(seed_value)

    # Simulating binding free energy (kcal/mol), usually between -5.5 and -11.0
    binding_affinity = round(random.uniform(-5.5, -11.2), 1)
    
    # Simulating binding probability
    binding_probability = round(random.uniform(0.35, 0.96), 2)
    
    # Dynamic active-site residues interactions
    amino_acids = ["ASP", "GLU", "LYS", "ARG", "HIS", "PHE", "TYR", "TRP", "SER", "THR", "ASN", "GLN", "CYS", "VAL", "LEU", "ILE"]
    key_residues = []
    num_residues = random.randint(3, 5)
    for _ in range(num_residues):
        aa = random.choice(amino_acids)
        pos = random.randint(15, length)
        key_residues.append(f"{aa}-{pos}")

    return ProteinAnalysis(
        name=name,
        length=length,
        source=source,
        binding_affinity=binding_affinity,
        binding_probability=binding_probability,
        key_residues=key_residues
    )

# =====================================================================
# API Endpoints
# =====================================================================

@app.get("/")
def read_root():
    return {
        "app": "BioNova-ADMET AI Platform",
        "status": "Running",
        "database_mode": db_mode,
        "endpoints": [
            "/api/predict",
            "/api/history",
            "/api/pubchem/import",
            "/api/ai/chat"
        ]
    }

@app.post("/api/predict", response_model=ADMETPredictionResponse)
async def predict(request: PredictionRequest):
    smiles = request.smiles.strip()
    if not smiles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SMILES string cannot be empty."
        )

    # 1. Physicochemical Property Calculation with RDKit
    try:
        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid SMILES string. RDKit could not parse the chemical structure."
            )
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error parsing SMILES with RDKit: {str(e)}"
        )

    # Calculate properties
    try:
        mw = round(float(Descriptors.MolWt(mol)), 2)
        logp = round(float(Descriptors.MolLogP(mol)), 2)
        h_donors = int(Descriptors.NumHDonors(mol))
        h_acceptors = int(Descriptors.NumHAcceptors(mol))
        tpsa = round(float(Descriptors.TPSA(mol)), 2)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error calculating molecular properties: {str(e)}"
        )

    # 2. Run GNN ADMET Predictions
    try:
        admet = run_chemprop_prediction(smiles)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error executing ADMET AI predictions: {str(e)}"
        )

    # 3. Simulate Target Protein Binding if provided
    protein_analysis = None
    if request.protein_name or request.protein_sequence or request.protein_file_name:
        try:
            protein_analysis = analyze_protein_interaction(smiles, request)
        except Exception as e:
            print(f"Error computing protein interaction: {e}")

    # Build DB entry
    db_entry = {
        "project_name": request.project_name,
        "smiles": smiles,
        "molecular_weight": mw,
        "logp": logp,
        "h_donors": h_donors,
        "h_acceptors": h_acceptors,
        "tpsa": tpsa,
        "absorption": admet["absorption"],
        "distribution": admet["distribution"],
        "metabolism": admet["metabolism"],
        "excretion": admet["excretion"],
        "toxicity": admet["toxicity"],
    }

    # Save to database (will fall back to SQLite if Supabase URL/KEY are default or invalid)
    saved_result, db_status = save_molecule(db_entry)

    # Construct complete API response
    response_data = ADMETPredictionResponse(
        id=saved_result.get("id"),
        smiles=saved_result["smiles"],
        molecular_weight=saved_result["molecular_weight"],
        logp=saved_result["logp"],
        h_donors=saved_result["h_donors"],
        h_acceptors=saved_result["h_acceptors"],
        tpsa=saved_result["tpsa"],
        absorption=saved_result["absorption"],
        distribution=saved_result["distribution"],
        metabolism=saved_result["metabolism"],
        excretion=saved_result["excretion"],
        toxicity=saved_result["toxicity"],
        created_at=saved_result.get("created_at"),
        db_status=db_status,
        protein_analysis=protein_analysis,
        svg=draw_molecule_svg(smiles)
    )

    return response_data

@app.post("/api/predict/batch", response_model=List[ADMETPredictionResponse])
async def predict_batch(request: BatchPredictionRequest):
    results = []
    for smiles in request.smiles_list:
        try:
            single_request = PredictionRequest(
                smiles=smiles,
                project_name=request.project_name,
                protein_name=request.protein_name,
                protein_sequence=request.protein_sequence,
                protein_file_name=request.protein_file_name,
                protein_file_content=request.protein_file_content
            )
            # Await the predict function
            result = await predict(single_request)
            results.append(result)
        except Exception as e:
            # Skip invalid SMILES strings in batch to allow valid ones to complete
            print(f"Skipping {smiles} due to error: {e}")
            continue
    return results

@app.get("/api/history", response_model=List[ADMETPredictionResponse])
async def get_history(limit: int = 15):
    """
    Retrieves the most recent ADMET prediction results from the active database.
    """
    history_data = get_molecule_history(limit)
    response_list = []
    
    for item in history_data:
        response_list.append(ADMETPredictionResponse(
            id=str(item.get("id")),
            project_name=item.get("project_name"),
            smiles=item.get("smiles"),
            molecular_weight=item.get("molecular_weight"),
            logp=item.get("logp"),
            h_donors=item.get("h_donors"),
            h_acceptors=item.get("h_acceptors"),
            tpsa=item.get("tpsa"),
            absorption=item.get("absorption"),
            distribution=item.get("distribution"),
            metabolism=item.get("metabolism"),
            excretion=item.get("excretion"),
            toxicity=item.get("toxicity"),
            created_at=item.get("created_at"),
            db_status="Loaded",
            svg=draw_molecule_svg(item.get("smiles"))
        ))
    return response_list

@app.get("/api/pubchem/import")
async def import_pubchem(query: str):
    """
    Fetches the Canonical SMILES and IUPAC name/title of a molecule from the PubChem REST API
    given its chemical name (e.g. aspirin, caffeine) or Compound ID (e.g. 2244).
    """
    query_str = query.strip()
    if not query_str:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="PubChem query parameter cannot be empty."
        )

    is_cid = query_str.isdigit()
    search_type = "cid" if is_cid else "name"
    
    # URL to fetch property CanonicalSMILES, IsomericSMILES, ConnectivitySMILES and Title
    url = f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/{search_type}/{urllib.parse.quote(query_str)}/property/CanonicalSMILES,IsomericSMILES,ConnectivitySMILES,Title/JSON"

    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (BioNova ADMET Agent)'})
        with urllib.request.urlopen(req, timeout=8) as response:
            data = json.loads(response.read().decode('utf-8'))
            properties = data["PropertyTable"]["Properties"][0]
            smiles = properties.get("CanonicalSMILES") or properties.get("IsomericSMILES") or properties.get("ConnectivitySMILES")
            title = properties.get("Title", query_str.capitalize())
            cid = properties.get("CID")
            
            if not smiles:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"SMILES structure not found for query '{query_str}' on PubChem."
                )

            return {
                "success": True,
                "smiles": smiles,
                "name": title,
                "cid": cid
            }
    except Exception as e:
        print(f"PubChem Fetch Error: {e}")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Compound '{query_str}' was not found on PubChem. Please double check the name or CID."
        )

@app.post("/api/ai/chat")
async def chat_with_bionova_ai(request: ChatRequest):
    """
    Provides BioNova AI guidance. Generates structured biochemical recommendations
    and SAR (Structure-Activity Relationship) suggestions based on the prediction.
    """
    msg = request.message.strip()
    if not msg:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message cannot be empty."
        )

    # Process request using dynamic suggestion generator
    try:
        response_content = generate_bionova_ai_response(msg, request.history, request.prediction)
        return {
            "role": "assistant",
            "content": response_content
        }
    except Exception as e:
        print(f"BioNova AI Chat Error: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating AI suggestions: {str(e)}"
        )

def generate_bionova_ai_response(message: str, history: List[ChatMessage], prediction: Optional[dict] = None) -> str:
    # 0. Check for Real LLM Integration via Gemini API
    api_key = os.environ.get("GEMINI_API_KEY")
    if genai and api_key:
        try:
            client = genai.Client(api_key=api_key)
            system_prompt = "You are BioNova AI, an expert molecular drug discovery and ADMET optimization assistant. You give advanced SAR tips, explain Lipinski's rules, and help analyze drug properties. Respond in Markdown formatting."
            
            if prediction:
                system_prompt += f"\nThe user is analyzing a molecule with SMILES `{prediction.get('smiles')}`. Its properties are: MW={prediction.get('molecular_weight')} Da, LogP={prediction.get('logp')}, TPSA={prediction.get('tpsa')} Å², Absorption Probability={prediction.get('absorption')}, Toxicity Risk={prediction.get('toxicity')}, CYP450 Metabolism Susceptibility={prediction.get('metabolism')}."
            
            contents = []
            for h in history:
                role = "model" if h.role == "assistant" else "user"
                # Strip out any purely simulated generic system messages from the history
                if "Hello! I am **BioNova AI**" in h.content: continue
                contents.append(types.Content(role=role, parts=[types.Part.from_text(h.content)]))
                
            contents.append(types.Content(role="user", parts=[types.Part.from_text(message)]))
            
            response = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.7,
                ),
            )
            if response.text:
                return response.text
        except Exception as e:
            print(f"Gemini API Error: {e}, falling back to rule-based engine.")

    # 1. Fallback: Rule-based engine if Gemini is unavailable
    message_lower = message.lower()
    
    # 1. Check if prediction context is available to provide custom SAR optimization tips
    if prediction:
        smiles = prediction.get("smiles", "")
        mw = prediction.get("molecular_weight", 0)
        logp = prediction.get("logp", 0)
        tpsa = prediction.get("tpsa", 0)
        abs_score = prediction.get("absorption", 0)
        tox_score = prediction.get("toxicity", 0)
        metabolism_score = prediction.get("metabolism", 0)
        
        issues = []
        recommendations = []
        
        if mw > 500:
            issues.append(f"High Molecular Weight ({mw} Da) exceeds Lipinski's limit.")
            recommendations.append(
                "• **Reduce Molecular Size**: Consider removing bulky, non-essential aromatic rings or aliphatic sidechains. "
                "Look for fragments that do not contribute directly to target binding. Bioisosteric replacement of a biphenyl "
                "with a single phenyl or heterocycle (e.g., pyridine) can reduce mass while maintaining spatial orientation."
            )
        
        if logp > 5.0:
            issues.append(f"High Lipophilicity (LogP = {logp}) risks poor solubility and off-target toxicity.")
            recommendations.append(
                "• **Lower LogP**: Introduce hydrophilic groups such as hydroxyl (-OH), primary/secondary amines (-NH2, -NHR), "
                "or morpholine rings. Alternatively, replace carbon atoms in rings with nitrogen (e.g., benzene to pyridine/pyrimidine) "
                "to lower logP by ~0.5 to 1.0 units per nitrogen atom."
            )
        elif logp < 0.5:
            issues.append(f"Low Lipophilicity (LogP = {logp}) may restrict passive membrane permeability.")
            recommendations.append(
                "• **Increase LogP**: Add small hydrophobic groups (e.g., methyl, ethyl, chlorine, or fluorine). "
                "Fluorination (e.g., introducing a -CF3 or -F group) can increase lipophilicity and metabolic stability "
                "without adding excessive molecular weight."
            )
            
        if abs_score < 0.65:
            issues.append(f"Suboptimal Intestinal Absorption ({int(abs_score*100)}%).")
            recommendations.append(
                "• **Improve Bioavailability**: Passive absorption is governed by LogP and TPSA. Keep TPSA "
                "below 140 Å² (ideally < 120 Å² for gut absorption, < 90 Å² for blood-brain barrier). If TPSA is high, "
                "de-polarize the molecule by converting exposed hydrogen-bond donors (like -OH or -NH2) into ethers or alkylated forms."
            )
            
        if tox_score > 0.50:
            issues.append(f"Elevated Toxicity Risk ({int(tox_score*100)}% GNN confidence flag).")
            recommendations.append(
                "• **Reduce Toxicity / hERG Risk**: High toxicity flags often result from strong basic amines or excessive "
                "lipophilicity. Consider lowering the basicity of amines by adding electron-withdrawing groups nearby "
                "(e.g., adding fluorine atoms, or replacing a basic piperidine with a morpholine or piperazin-2-one). "
                "Ensure LogP is maintained in the range of 1.0 - 3.0 to minimize general off-target binding."
            )
            
        if metabolism_score > 0.65:
            issues.append(f"High CYP450 Metabolism Susceptibility ({int(metabolism_score*100)}% GNN flag).")
            recommendations.append(
                "• **Block Metabolic Soft Spots**: Identify sites of metabolic oxidation (typically electron-rich aromatic rings or "
                "benzylic carbons). Introduce a fluorine or chlorine atom at the para-position of phenyl rings to block cytochrome "
                "P450 hydroxylation, or introduce steric hindrance around the labile bond."
            )

        # Standard check if they are asking specifically about optimization, SAR, or improvements
        if any(keyword in message_lower for keyword in ["optimiz", "sar", "suggest", "improv", "modif", "design", "structure", "change", "group", "chemical", "help", "guide"]):
            response_content = (
                f"### BioNova AI — Advanced SAR & Optimization Analysis\n\n"
                f"Here is a comprehensive biochemical Structure-Activity Relationship (SAR) analysis for your active molecule (**SMILES**: `{smiles[:30]}...`):\n\n"
            )
            
            if issues:
                response_content += "**Identified Optimization Targets:**\n" + "\n".join([f"- {iss}" for iss in issues]) + "\n\n"
                response_content += "**Chemical Modifications & Step-by-Step SAR Suggestions:**\n" + "\n".join(recommendations) + "\n\n"
            else:
                response_content += (
                    "**Excellent Starting Profile!** The compound satisfies Lipinski's Rule of 5 and displays well-balanced ADMET metrics. "
                    "For further lead optimization:\n"
                    "- Introduce target-specific pharmacophores to enhance binding affinity.\n"
                    "- Verify solubility in formulation media.\n"
                    "- Conduct bioisosteric scans on peripheral functional groups to map the binding pocket boundary.\n\n"
                )
            
            response_content += (
                "**Recommended Bioisosteres & Scaffolding Tactics:**\n"
                "- Replace ester linkages with 1,2,4-oxadiazole rings to drastically increase metabolic stability.\n"
                "- Use a tetrazole ring instead of a carboxylic acid to maintain the charge state while increasing lipophilicity slightly for permeability.\n"
                "- Convert a benzene ring into pyridine or pyrimidine to lower LogP and improve aqueous solubility.\n"
                "- Employ fluorine substitution (e.g. -CF3 or -F) to block oxidative metabolic pathways without changing steric bulk.\n"
                "- Replace piperidine groups with morpholine to decrease basicity and avoid hERG binding."
            )
            return response_content

    # 2. General conversational responses about drug discovery, ADMET, and SAR
    if any(k in message_lower for k in ["hello", "hi", "hey", "greet"]):
        return (
            "Hello! I am **BioNova AI**, your advanced molecular drug discovery assistant. I can help you with:\n\n"
            "1. **ADMET Optimization**: Suggesting targeted modifications to improve solubility, permeability, or reduce hERG toxicity.\n"
            "2. **SAR Advice**: Recommending state-of-the-art bioisosteres and functional group alterations.\n"
            "3. **Target Binding**: Analyzing protein docking characteristics, affinities, and pocket residues.\n"
            "4. **Batch Screening**: If you need to evaluate multiple compounds, I can analyze the best candidates!\n\n"
            "To get started, enter a SMILES string (or multiple for batch processing), run the pipeline, and ask me for recommendations!"
        )
        
    elif "lipinski" in message_lower:
        return (
            "### Lipinski's Rule of 5 (Ro5)\n\n"
            "Lipinski's Rule of 5 is a rule of thumb to evaluate **drug-likeness** (oral bioavailability). A compound is likely "
            "to be orally active if it has:\n"
            "- **Molecular Weight** ≤ 500 Daltons\n"
            "- **Octanol-water partition coefficient (LogP)** ≤ 5.0\n"
            "- **Hydrogen bond donors** ≤ 5 (expressed as sum of OHs and NHs)\n"
            "- **Hydrogen bond acceptors** ≤ 10 (expressed as sum of Ns and Os)\n\n"
            "BioNova-ADMET AI checks these parameters automatically. When a rule is violated, you can ask me for ideas "
            "to modify the structure to bring it back in compliance."
        )
        
    elif "pubchem" in message_lower:
        return (
            "### PubChem Integration\n\n"
            "You can import molecules directly from PubChem! Use the **Import from PubChem** button, type in a common name "
            "(e.g., 'aspirin', 'metformin') or a PubChem Compound ID (CID, e.g., '2244'), and the system will automatically fetch "
            "the correct SMILES structure for you to analyze."
        )
        
    elif "protein" in message_lower or "target" in message_lower:
        return (
            "### Target Protein Analysis\n\n"
            "You can specify a target protein by:\n"
            "1. Typing its **name** or **FASTA sequence** directly into the input field.\n"
            "2. Uploading a **FASTA or PDB file**.\n\n"
            "When you run the pipeline, BioNova-ADMET AI calculates an estimated **Binding Affinity (ΔG, kcal/mol)** "
            "and **Binding Probability** based on your molecule and target protein parameters, identifying the key interacting amino acid residues."
        )
        
    # Default fallback response
    return (
        f"I received your question: \"{message}\"\n\n"
        "As **BioNova AI**, I am trained to guide you in structure-activity relationship (SAR) design. "
        "Here are some general tips for optimization:\n"
        "- **Permeability**: If passive permeability is low, consider reducing the number of hydrogen bond donors or capping polar groups.\n"
        "- **Metabolic Stability**: Try replacing metabolic soft spots (like methyls or ester chains) with halogens (fluorine, chlorine) or ether chains.\n"
        "- **Solubility**: Introduce heterocycles containing nitrogen or oxygen, which can form hydrogen bonds with water.\n\n"
        "If you have run a prediction, click the **Ask BioNova AI for SAR Tips** button to analyze your molecule's specific values."
    )

if __name__ == "__main__":
    import uvicorn
    # Local run on port 8001
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
