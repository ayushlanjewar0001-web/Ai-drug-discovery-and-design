'use strict';
'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Dna, 
  Cpu, 
  Zap, 
  Settings, 
  AlertCircle, 
  History, 
  Database, 
  Compass,
  ArrowRight,
  RefreshCw,
  Layers,
  Thermometer,
  ShieldAlert,
  Send,
  Upload,
  Search,
  FileText,
  Sparkles,
  X,
  Download,
  FolderPlus,
  LayoutDashboard,
  CheckCircle2,
  Menu,
  Eye,
  Settings2,
  Trash2,
  FileDown
} from 'lucide-react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Cell,
  ReferenceArea
} from 'recharts';

interface ProteinAnalysis {
  name?: string;
  length?: number;
  binding_affinity: number;
  binding_probability: number;
  key_residues: string[];
  source: string;
}

interface ADMETPrediction {
  id?: string;
  smiles: string;
  molecular_weight: number;
  logp: number;
  h_donors: number;
  h_acceptors: number;
  tpsa: number;
  absorption: number;
  distribution: number;
  metabolism: number;
  excretion: number;
  toxicity: number;
  created_at?: string;
  db_status?: string;
  protein_analysis?: ProteinAnalysis;
  project_name?: string;
  svg?: string;
}

const PRESETS = [
  { name: 'Aspirin', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O', desc: 'Standard benchmark' },
  { name: 'Ibuprofen', smiles: 'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O', desc: 'NSAID benchmark' },
  { name: 'Imatinib', smiles: 'CC1=C(C=C(C=C1)NC(=O)C2=CC=C(C=C2)CN3CCN(CC3)C)NC4=NC=CC(=N4)C5=CC=CN=C5', desc: 'Kinase inhibitor' }
];

export default function ADMETDashboard() {
  const [backendUrl, setBackendUrl] = useState(
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001'
  );
  
  // Layout state
  const [activeTab, setActiveTab] = useState<'new_experiment' | 'projects'>('new_experiment');
  const [showSettings, setShowSettings] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Experiment state
  const [projectName, setProjectName] = useState('');
  const [smiles, setSmiles] = useState('');
  
  // Target Protein State
  const [proteinName, setProteinName] = useState('');
  const [proteinSequence, setProteinSequence] = useState('');
  const [proteinFileName, setProteinFileName] = useState('');
  const [proteinFileContent, setProteinFileContent] = useState('');

  // Pipeline state
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [predictionList, setPredictionList] = useState<ADMETPrediction[]>([]);
  const [selectedPrediction, setSelectedPrediction] = useState<ADMETPrediction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ADMETPrediction[]>([]);

  // PubChem Importer State
  const [pubchemQuery, setPubchemQuery] = useState('');
  const [pubchemLoading, setPubchemLoading] = useState(false);
  const [pubchemError, setPubchemError] = useState<string | null>(null);
  const [pubchemSuccess, setPubchemSuccess] = useState<string | null>(null);

  // Lead Optimization Sandbox State
  const [sandboxSmiles, setSandboxSmiles] = useState('');
  const [sandboxPrediction, setSandboxPrediction] = useState<ADMETPrediction | null>(null);
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchHistory();
  }, []);

  useEffect(() => {
    if (mounted) fetchHistory();
  }, [backendUrl]);

  // Synchronize sandbox state with chosen candidate
  useEffect(() => {
    if (selectedPrediction) {
      setSandboxSmiles(selectedPrediction.smiles);
      setSandboxPrediction(null);
      setSandboxError(null);
    }
  }, [selectedPrediction]);

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${backendUrl}/api/history?limit=15`, {
        headers: { 'ngrok-skip-browser-warning': '69420' }
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.warn("Could not load prediction history.", err);
    }
  };

  const exportToCSV = () => {
    if (history.length === 0) return;
    const headers = ['ID', 'Project', 'SMILES', 'Molecular Weight', 'LogP', 'H-Donors', 'H-Acceptors', 'TPSA', 'Absorption', 'Distribution', 'Metabolism', 'Excretion', 'Toxicity'];
    const rows = history.map(row => [
      row.id || '', row.project_name || '', row.smiles, row.molecular_weight, row.logp, row.h_donors, row.h_acceptors, row.tpsa, row.absorption, row.distribution, row.metabolism, row.excretion, row.toxicity
    ]);
    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "bionova_admet_batch_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleProteinFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProteinFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      if (evt.target?.result) setProteinFileContent(evt.target.result as string);
    };
    reader.readAsText(file);
  };

  const handleSmilesFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      if (evt.target?.result) {
        const text = evt.target.result as string;
        const lines = text.split(/\n|,/).map(l => l.trim()).filter(l => l && l.length > 3);
        setSmiles(lines.join('\n'));
      }
    };
    reader.readAsText(file);
  };

  const runPipeline = async () => {
    if (!smiles.trim()) {
      setError("Please input at least one SMILES string or upload a batch file.");
      return;
    }

    setLoading(true);
    setError(null);
    setPredictionList([]);
    setSelectedPrediction(null);

    const steps = [
      'Parsing batch SMILES strings...',
      'Computing RDKit physicochemical properties...',
      'Mapping GNN atom/bond tensors...',
      proteinName || proteinFileName ? 'Executing protein docking models...' : '',
      'Running Chemprop ADMET models...',
      'Saving results to active project...',
      'Pipeline completed!'
    ].filter(Boolean);

    let currentStep = 0;
    setLoadingStep(steps[0]);

    const stepInterval = setInterval(() => {
      if (currentStep < steps.length - 2) {
        currentStep++;
        setLoadingStep(steps[currentStep]);
      }
    }, 450);

    try {
      const smilesList = smiles.split(/,|\n/).map(s => s.trim()).filter(Boolean);
      const isBatch = smilesList.length > 1;

      let response;
      if (isBatch) {
        response = await fetch(`${backendUrl}/api/predict/batch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': '69420',
          },
          body: JSON.stringify({ 
            smiles_list: smilesList,
            protein_name: proteinName || undefined,
            protein_sequence: proteinSequence || undefined,
            protein_file_name: proteinFileName || undefined,
            protein_file_content: proteinFileContent || undefined
          }),
        });
      } else {
        response = await fetch(`${backendUrl}/api/predict`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': '69420',
          },
          body: JSON.stringify({ 
            smiles: smilesList[0],
            protein_name: proteinName || undefined,
            protein_sequence: proteinSequence || undefined,
            protein_file_name: proteinFileName || undefined,
            protein_file_content: proteinFileContent || undefined
          }),
        });
      }

      clearInterval(stepInterval);

      if (!response.ok) {
        const errDetail = await response.json();
        throw new Error(errDetail.detail || 'Prediction failed.');
      }

      setLoadingStep(steps[steps.length - 1]);
      const data = await response.json();
      
      setTimeout(() => {
        let results = isBatch ? data : [data];
        
        if (projectName) {
          results = results.map((r: ADMETPrediction) => ({ ...r, project_name: projectName }));
        }

        results.sort((a: ADMETPrediction, b: ADMETPrediction) => {
          const scoreA = a.absorption - a.toxicity * 1.5;
          const scoreB = b.absorption - b.toxicity * 1.5;
          return scoreB - scoreA;
        });

        setPredictionList(results);
        setSelectedPrediction(results[0]);
        setLoading(false);
        fetchHistory();
      }, 400);

    } catch (err: any) {
      clearInterval(stepInterval);
      setError(err.message || 'Failed to connect to the backend server.');
      setLoading(false);
    }
  };

  const handlePubChemImport = async () => {
    if (!pubchemQuery.trim()) return;
    setPubchemLoading(true);
    setPubchemError(null);
    setPubchemSuccess(null);
    try {
      const res = await fetch(`${backendUrl}/api/pubchem/import?query=${encodeURIComponent(pubchemQuery.trim())}`, {
        headers: { 'ngrok-skip-browser-warning': '69420' }
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Compound not found on PubChem');
      }
      const data = await res.json();
      setSmiles(prev => prev ? `${prev}\n${data.smiles}` : data.smiles);
      setPubchemSuccess(`Imported "${data.name}" successfully!`);
      setPubchemQuery('');
    } catch (err: any) {
      setPubchemError(err.message || 'Error fetching from PubChem.');
    } finally {
      setPubchemLoading(false);
    }
  };

  const runSandboxPrediction = async () => {
    if (!sandboxSmiles.trim()) return;
    setSandboxLoading(true);
    setSandboxError(null);
    try {
      const response = await fetch(`${backendUrl}/api/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': '69420',
        },
        body: JSON.stringify({ 
          smiles: sandboxSmiles.trim(),
          protein_name: proteinName || undefined,
          protein_sequence: proteinSequence || undefined,
          protein_file_name: proteinFileName || undefined,
          protein_file_content: proteinFileContent || undefined
        }),
      });
      if (!response.ok) {
        const errDetail = await response.json();
        throw new Error(errDetail.detail || 'Prediction failed.');
      }
      const data = await response.json();
      setSandboxPrediction(data);
    } catch (err: any) {
      setSandboxError(err.message || 'Failed to analyze modified structure.');
    } finally {
      setSandboxLoading(false);
    }
  };

  const getRadarData = (pred: ADMETPrediction) => [
    { name: 'Absorption', value: Math.round(pred.absorption * 100) },
    { name: 'Distribution', value: Math.round(pred.distribution * 100) },
    { name: 'Metabolism', value: Math.round(pred.metabolism * 100) },
    { name: 'Excretion', value: Math.round(pred.excretion * 100) },
    { name: 'Toxicity', value: Math.round(pred.toxicity * 100) },
  ];

  return (
    <div className="flex h-screen w-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className={`flex flex-col border-r border-slate-200/80 bg-white transition-all duration-350 shrink-0 ${sidebarOpen ? 'w-64' : 'w-20'}`}>
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5 shrink-0">
          {sidebarOpen ? (
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md shadow-blue-500/10">
                <Dna className="h-5 w-5 text-white" />
                <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2 rounded-full bg-emerald-500 shadow" />
              </div>
              <div>
                <p className="font-extrabold text-sm text-slate-900 tracking-tight leading-none">BioNova AI</p>
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">ADMET Profiler</p>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-md">
              <Dna className="h-5 w-5 text-white" />
            </div>
          )}
          {sidebarOpen && (
            <button onClick={() => setSidebarOpen(false)} className="p-1.5 rounded-lg text-slate-450 hover:bg-slate-100 hover:text-slate-700 transition">
              <Menu className="h-4.5 w-4.5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-1.5">
          {!sidebarOpen && (
            <button onClick={() => setSidebarOpen(true)} className="mx-auto flex items-center justify-center p-2 rounded-xl text-slate-450 hover:bg-slate-100 mb-4 transition">
              <Menu className="h-5 w-5" />
            </button>
          )}

          <button
            onClick={() => setActiveTab('new_experiment')}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-xs font-bold transition-all duration-200 ${
              activeTab === 'new_experiment' 
                ? 'bg-blue-50 text-blue-600 shadow-sm' 
                : 'text-slate-650 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <FolderPlus className={`h-4.5 w-4.5 ${activeTab === 'new_experiment' ? 'text-blue-600' : 'text-slate-400'}`} />
            {sidebarOpen && <span>New Experiment</span>}
          </button>
          
          <button
            onClick={() => setActiveTab('projects')}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-xs font-bold transition-all duration-200 ${
              activeTab === 'projects' 
                ? 'bg-blue-50 text-blue-600 shadow-sm' 
                : 'text-slate-650 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className={`h-4.5 w-4.5 ${activeTab === 'projects' ? 'text-blue-600' : 'text-slate-400'}`} />
            {sidebarOpen && <span>Project Database</span>}
          </button>
        </div>

        <div className="border-t border-slate-100 p-4 shrink-0">
          <div className="flex items-center gap-3 px-1">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-xs font-bold text-white shadow-sm">A</div>
            {sidebarOpen && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate">Ayush Lanjewar</p>
                <p className="text-[10px] text-slate-400 font-medium">Platform Admin</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 relative">
        
        {/* Top Header Row */}
        <header className="h-16 border-b border-slate-200/80 bg-white flex items-center justify-between px-8 shrink-0">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            {activeTab === 'new_experiment' && "Create New Screening Experiment"}
            {activeTab === 'projects' && "Project Workspace & Results"}
          </h2>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-slate-350 hover:text-slate-950 transition-all shadow-sm"
          >
            <Settings className="h-4.5 w-4.5" />
            Backend Configuration
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Settings Box */}
          <AnimatePresence>
            {showSettings && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-premium flex max-w-xl items-center gap-3">
                  <div className="flex-1">
                    <label className="text-[10px] font-bold text-slate-450 uppercase block mb-1.5">FastAPI Server URL</label>
                    <input type="text" value={backendUrl} onChange={(e) => setBackendUrl(e.target.value)} placeholder="http://localhost:8001" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition" />
                  </div>
                  <button onClick={fetchHistory} className="self-end flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-850 px-4 py-2.5 text-xs font-bold text-white transition active:scale-95 whitespace-nowrap">
                    <RefreshCw className="h-3.5 w-3.5" /> Test Connection
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TAB 1: NEW EXPERIMENT */}
          {activeTab === 'new_experiment' && (
            <div className="max-w-[1400px] mx-auto space-y-6">
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left: Metadata & Target */}
                <div className="space-y-6">
                  {/* Project Setup */}
                  <div className="glass-panel rounded-2xl p-6 shadow-premium">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <FolderPlus className="h-4.5 w-4.5 text-blue-600" />
                      1. Experiment Information
                    </h3>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Project Name</label>
                      <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="e.g. Kinase Inhibitor Screen Alpha" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-850 outline-none focus:border-blue-500 focus:bg-white transition shadow-sm" />
                    </div>
                  </div>

                  {/* PubChem Search Importer */}
                  <div className="glass-panel rounded-2xl p-6 shadow-premium">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Search className="h-4.5 w-4.5 text-blue-600" />
                      PubChem Import Module
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Chemical Identifier / CID</label>
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            value={pubchemQuery} 
                            onChange={(e) => setPubchemQuery(e.target.value)} 
                            placeholder="e.g. aspirin, caffeine, 2244" 
                            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-850 outline-none focus:border-blue-500 focus:bg-white transition" 
                            onKeyDown={(e) => e.key === 'Enter' && handlePubChemImport()}
                          />
                          <button
                            onClick={handlePubChemImport}
                            disabled={pubchemLoading || !pubchemQuery.trim()}
                            className="px-5 py-2.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition disabled:opacity-50 active:scale-95 shadow-md shadow-blue-500/10"
                          >
                            {pubchemLoading ? 'Loading...' : 'Import'}
                          </button>
                        </div>
                      </div>
                      
                      {pubchemError && (
                        <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" /> {pubchemError}</p>
                      )}
                      {pubchemSuccess && (
                        <p className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5" /> {pubchemSuccess}</p>
                      )}
                    </div>
                  </div>

                  {/* Target Protein */}
                  <div className="glass-panel rounded-2xl p-6 shadow-premium">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Dna className="h-4.5 w-4.5 text-blue-600" />
                      2. Target Receptor Profile (Optional Docking)
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Protein Identifier / Name</label>
                        <input type="text" value={proteinName} onChange={(e) => setProteinName(e.target.value)} placeholder="e.g. EGFR Kinase Domain (6X18)" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-850 outline-none focus:border-blue-500 focus:bg-white transition" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Upload Receptor coordinates (.pdb / .fasta)</label>
                        <div className="relative flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-5 hover:border-blue-500/50 hover:bg-white transition cursor-pointer">
                          <div className="flex flex-col items-center gap-1.5">
                            <Upload className="h-5 w-5 text-slate-400" />
                            <span className="text-xs font-bold text-slate-500">Click to upload coordinate files</span>
                          </div>
                          <input type="file" accept=".pdb,.fasta,.fa,.txt" onChange={handleProteinFileUpload} className="absolute inset-0 cursor-pointer opacity-0" />
                        </div>
                        {proteinFileName && (
                          <div className="mt-3 flex items-center justify-between rounded-xl bg-blue-50/60 border border-blue-100 px-3 py-2">
                            <span className="text-xs font-mono font-semibold text-blue-700 truncate"><FileText className="inline h-3.5 w-3.5 mr-1.5"/>{proteinFileName}</span>
                            <button onClick={() => {setProteinFileName(''); setProteinFileContent('');}} className="text-xs font-bold text-rose-600 hover:text-rose-700">Remove</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Compound Inputs */}
                <div className="glass-panel rounded-2xl p-6 shadow-premium flex flex-col">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Layers className="h-4.5 w-4.5 text-indigo-600" />
                    3. Screening Compound Library
                  </h3>
                  
                  <div className="flex-1 flex flex-col min-h-[280px]">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Input SMILES (one per line)</label>
                      <div className="relative overflow-hidden inline-flex">
                        <button className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition">
                          <Upload className="h-3.5 w-3.5" /> Upload CSV
                        </button>
                        <input type="file" accept=".csv,.txt" onChange={handleSmilesFileUpload} className="absolute inset-0 cursor-pointer opacity-0" />
                      </div>
                    </div>
                    
                    <textarea 
                      value={smiles} 
                      onChange={(e) => setSmiles(e.target.value)} 
                      placeholder="e.g. CC(=O)OC1=CC=CC=C1C(=O)O&#10;CN1C=NC2=C1C(=O)N(C(=O)N2C)C" 
                      className="flex-1 w-full rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-xs font-mono text-slate-800 outline-none resize-none focus:border-blue-500 focus:bg-white transition"
                    />

                    {/* Presets */}
                    <div className="mt-4">
                      <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-2 block">Quick add benchmarks:</span>
                      <div className="flex flex-wrap gap-2">
                        {PRESETS.map((p) => (
                          <button key={p.name} onClick={() => setSmiles(prev => prev ? prev + '\n' + p.smiles : p.smiles)} className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-650 hover:border-blue-500 hover:text-blue-600 transition shadow-sm">
                            + {p.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Execution Bar */}
              <div className="flex items-center justify-between p-5 rounded-2xl bg-white border border-slate-200/80 shadow-premium">
                <div>
                  <span className="block text-xs font-extrabold text-slate-900 uppercase tracking-wider">Ready to Screen Library</span>
                  <span className="text-[11px] text-slate-450 font-medium">BioNova GNN Engine &amp; RDKit physicochemical calculations.</span>
                </div>
                <button
                  onClick={runPipeline}
                  disabled={loading || !smiles.trim()}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-blue-500/10 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                >
                  {loading ? <div className="h-4.5 w-4.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Zap className="h-4.5 w-4.5" />}
                  {loading ? 'Running Screening...' : 'Execute ADMET Pipeline'}
                </button>
              </div>

              {/* Loading Indicator */}
              {loading && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-center shadow-premium">
                  <div className="relative">
                    <div className="h-16 w-16 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin"></div>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"><Dna className="h-6 w-6 text-indigo-650 animate-pulse" /></div>
                  </div>
                  <h3 className="mt-6 text-sm font-bold text-slate-900 tracking-wide">Processing Molecule Library</h3>
                  <p className="mt-1.5 text-xs font-mono font-bold text-blue-600">{loadingStep}</p>
                </div>
              )}

              {/* ERROR */}
              {error && (
                <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-650">
                  <AlertCircle className="h-5 w-5 flex-shrink-0 text-rose-650" /> <span className="font-extrabold uppercase">Error:</span> {error}
                </div>
              )}

              {/* RESULTS: RANKED TABLE & SIDE DETAILS */}
              {predictionList.length > 0 && !loading && (
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    
                    {/* Left Panel: Ranked Table & Lipinski Plot */}
                    <div className="xl:col-span-7 space-y-6">
                      
                      {/* Ranked Table */}
                      <div className="glass-panel rounded-2xl p-6 shadow-premium bg-white">
                        <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3.5">
                          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                            Ranked Batch Screening Results
                          </h3>
                          <span className="text-xs font-bold text-slate-450 bg-slate-50 border border-slate-150 px-2.5 py-0.5 rounded-lg">{predictionList.length} compounds</span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                <th className="py-3 pl-4 rounded-tl-lg">Rank</th>
                                <th className="py-3">Compound SMILES</th>
                                <th className="py-3 text-center">MW</th>
                                <th className="py-3 text-center">LogP</th>
                                <th className="py-3 text-center">Absorption</th>
                                <th className="py-3 text-center">Toxicity</th>
                                <th className="py-3 pr-4 rounded-tr-lg text-right">Fitness Score</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono text-slate-650">
                              {predictionList.map((pred, idx) => {
                                const score = pred.absorption - pred.toxicity * 1.5;
                                const scoreNormalized = Math.max(0, Math.min(100, (score + 1) * 50));
                                return (
                                  <tr 
                                    key={idx}
                                    onClick={() => setSelectedPrediction(pred)}
                                    className={`group transition duration-150 cursor-pointer ${selectedPrediction?.smiles === pred.smiles ? 'bg-blue-50/60 border-l-4 border-l-blue-600' : 'hover:bg-slate-50/50 border-l-4 border-l-transparent'}`}
                                  >
                                    <td className="py-3.5 pl-4 font-sans font-bold text-slate-900">#{idx + 1}</td>
                                    <td className="py-3.5 max-w-[160px] truncate text-slate-500 group-hover:text-blue-600 font-medium" title={pred.smiles}>{pred.smiles}</td>
                                    <td className="py-3.5 text-center font-sans font-bold text-slate-700">{pred.molecular_weight}</td>
                                    <td className="py-3.5 text-center font-sans font-bold text-slate-700">{pred.logp}</td>
                                    <td className="py-3.5 text-center text-emerald-600 font-bold">{Math.round(pred.absorption * 100)}%</td>
                                    <td className="py-3.5 text-center">
                                      <span className={`font-bold ${pred.toxicity > 0.45 ? 'text-rose-600' : 'text-slate-600'}`}>
                                        {Math.round(pred.toxicity * 100)}%
                                      </span>
                                    </td>
                                    <td className="py-3.5 pr-4 text-right font-sans font-black text-blue-600">
                                      {scoreNormalized.toFixed(1)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Interactive Scatter Plot */}
                      <div className="glass-panel rounded-2xl p-6 shadow-premium bg-white">
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-2">
                          <Compass className="h-4.5 w-4.5 text-blue-600" />
                          Lipinski Space Profiler (MW vs LogP)
                        </h3>
                        <p className="text-[11px] text-slate-450 font-medium mb-4">
                          Green area marks the optimal Lipinski Rule of 5 "Drug-likeness" territory (MW ≤ 500 Da, LogP -2.0 to 5.0). Click points to select candidates.
                        </p>
                        <div className="h-[260px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: -20 }}>
                              <XAxis
                                type="number"
                                dataKey="x"
                                name="Molecular Weight"
                                unit=" Da"
                                stroke="#64748b"
                                fontSize={9}
                                domain={[0, 'auto']}
                              />
                              <YAxis
                                type="number"
                                dataKey="y"
                                name="LogP"
                                stroke="#64748b"
                                fontSize={9}
                                domain={['auto', 'auto']}
                              />
                              <ZAxis type="number" range={[80, 80]} />
                              <Tooltip
                                cursor={{ strokeDasharray: '3 3' }}
                                content={({ active, payload }) => {
                                  if (active && payload && payload.length) {
                                    const data = payload[0].payload;
                                    return (
                                      <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-lg text-[10px] space-y-1">
                                        <p className="font-extrabold text-slate-900">{data.name}</p>
                                        <p className="text-slate-500 font-medium">MW: <span className="text-slate-800 font-bold font-mono">{data.x} Da</span></p>
                                        <p className="text-slate-500 font-medium">LogP: <span className="text-slate-800 font-bold font-mono">{data.y}</span></p>
                                        <p className="text-blue-600 font-bold mt-1">Click to select</p>
                                      </div>
                                    );
                                  }
                                  return null;
                                }}
                              />
                              <ReferenceArea
                                x1={0}
                                x2={500}
                                y1={-2}
                                y2={5.0}
                                fill="#10b981"
                                fillOpacity={0.06}
                                stroke="#10b981"
                                strokeOpacity={0.15}
                                strokeDasharray="3 3"
                              />
                              <Scatter
                                name="Compounds"
                                data={predictionList.map((p, idx) => ({
                                  x: p.molecular_weight,
                                  y: p.logp,
                                  name: `Compound #${idx + 1}`,
                                  pred: p
                                }))}
                                onClick={(node) => setSelectedPrediction(node.pred)}
                                cursor="pointer"
                              >
                                {predictionList.map((p, index) => {
                                  const isSelected = selectedPrediction?.smiles === p.smiles;
                                  return (
                                    <Cell
                                      key={`cell-${index}`}
                                      fill={isSelected ? '#d946ef' : '#2563eb'}
                                      stroke={isSelected ? '#fdf4ff' : '#1d4ed8'}
                                      strokeWidth={isSelected ? 2 : 1}
                                      r={isSelected ? 7 : 5}
                                    />
                                  );
                                })}
                              </Scatter>
                            </ScatterChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                    </div>

                    {/* Right Panel: Selected Candidate Profile & Optimization */}
                    <div className="xl:col-span-5 space-y-6">
                      
                      {/* Selected Compound Profile */}
                      {selectedPrediction && (
                        <div className="glass-panel rounded-2xl p-6 shadow-premium bg-white">
                          <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between">
                            <div>
                              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Candidate Details</h3>
                              <p className="text-[10px] font-mono text-slate-400 mt-0.5 truncate max-w-[200px]" title={selectedPrediction.smiles}>{selectedPrediction.smiles}</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-100 text-xs font-bold text-blue-600 font-mono">
                              FITNESS: {Math.max(0, Math.min(100, (selectedPrediction.absorption - selectedPrediction.toxicity * 1.5 + 1) * 50)).toFixed(1)}
                            </span>
                          </div>

                          {/* 2D Structure Rendering */}
                          <div className="flex justify-center bg-slate-50 border border-slate-200/80 rounded-2xl p-3 h-[180px] w-full items-center overflow-hidden mb-4 shadow-inner">
                            {selectedPrediction.svg ? (
                              <div 
                                className="scale-95 select-none [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-[160px] [&>svg]:mx-auto" 
                                dangerouslySetInnerHTML={{ __html: selectedPrediction.svg }} 
                              />
                            ) : (
                              <div className="text-[10px] text-slate-450 font-mono">2D chemical structure layout</div>
                            )}
                          </div>

                          {/* Radar Chart */}
                          <div className="mb-4">
                            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">ADMET Properties Map</h4>
                            <div className="h-[180px] w-full bg-slate-50/50 rounded-2xl border border-slate-200 flex items-center justify-center p-1">
                              <ResponsiveContainer width="100%" height="100%">
                                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={getRadarData(selectedPrediction)}>
                                  <PolarGrid stroke="#e2e8f0" />
                                  <PolarAngleAxis dataKey="name" stroke="#64748b" fontSize={8} fontWeight="bold" />
                                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#cbd5e1" tick={false} />
                                  <Radar
                                    name="ADMET"
                                    dataKey="value"
                                    stroke="#2563eb"
                                    fill="#3b82f6"
                                    fillOpacity={0.15}
                                  />
                                  <Tooltip
                                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', fontSize: '9px', fontWeight: 'bold' }}
                                  />
                                </RadarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>

                          {/* Properties Table */}
                          <div className="grid grid-cols-2 gap-2.5 text-xs mb-4">
                            <div className="bg-slate-50/55 rounded-xl border border-slate-150 p-2.5">
                              <span className="block text-slate-400 font-bold text-[9px] uppercase">Mol Weight</span>
                              <span className="font-mono text-slate-800 font-extrabold">{selectedPrediction.molecular_weight} Da</span>
                            </div>
                            <div className="bg-slate-50/55 rounded-xl border border-slate-150 p-2.5">
                              <span className="block text-slate-400 font-bold text-[9px] uppercase">LogP (Lipophilicity)</span>
                              <span className="font-mono text-slate-800 font-extrabold">{selectedPrediction.logp}</span>
                            </div>
                            <div className="bg-slate-50/55 rounded-xl border border-slate-150 p-2.5">
                              <span className="block text-slate-400 font-bold text-[9px] uppercase">H-Donors / Acceptors</span>
                              <span className="font-mono text-slate-800 font-extrabold">{selectedPrediction.h_donors} / {selectedPrediction.h_acceptors}</span>
                            </div>
                            <div className="bg-slate-50/55 rounded-xl border border-slate-150 p-2.5">
                              <span className="block text-slate-400 font-bold text-[9px] uppercase">TPSA</span>
                              <span className="font-mono text-slate-800 font-extrabold">{selectedPrediction.tpsa} Å²</span>
                            </div>
                          </div>

                          {/* Protein Docking Details (if computed) */}
                          {selectedPrediction.protein_analysis && (
                            <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3.5 text-xs space-y-2 mb-4">
                              <h4 className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Docking Analysis ({selectedPrediction.protein_analysis.name})</h4>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <span className="block text-slate-450 text-[10px]">Binding Energy</span>
                                  <span className="font-mono text-emerald-600 font-extrabold">{selectedPrediction.protein_analysis.binding_affinity} kcal/mol</span>
                                </div>
                                <div>
                                  <span className="block text-slate-450 text-[10px]">Docking Probability</span>
                                  <span className="font-mono text-slate-800 font-extrabold">{Math.round(selectedPrediction.protein_analysis.binding_probability * 100)}%</span>
                                </div>
                              </div>
                              <div>
                                <span className="block text-slate-450 text-[10px] mb-1">Key Contact Residues</span>
                                <div className="flex flex-wrap gap-1">
                                  {selectedPrediction.protein_analysis.key_residues.map((res, ri) => (
                                    <span key={ri} className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[9px] font-mono text-slate-650 font-bold">{res}</span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Lead Optimization Sandbox */}
                      {selectedPrediction && (
                        <div className="glass-panel rounded-2xl p-6 shadow-premium bg-white border-indigo-100">
                          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 mb-1.5">
                            <Zap className="h-4.5 w-4.5 text-indigo-600" />
                            Lead Optimization Sandbox
                          </h3>
                          <p className="text-[11px] text-slate-450 font-medium mb-4">
                            Tweak the SMILES string below to run comparative ADMET shift calculations instantly.
                          </p>

                          <div className="space-y-4">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Modify SMILES representation</label>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={sandboxSmiles}
                                  onChange={(e) => setSandboxSmiles(e.target.value)}
                                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono text-slate-800 outline-none focus:border-indigo-500 focus:bg-white transition"
                                />
                                <button
                                  onClick={() => setSandboxSmiles(selectedPrediction.smiles)}
                                  className="px-3.5 py-2 text-xs font-bold border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl transition"
                                  title="Reset to Original"
                                >
                                  Reset
                                </button>
                              </div>
                            </div>

                            <button
                              onClick={runSandboxPrediction}
                              disabled={sandboxLoading || !sandboxSmiles.trim() || sandboxSmiles === selectedPrediction.smiles}
                              className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs rounded-xl transition disabled:opacity-50 active:scale-95 flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/10"
                            >
                              {sandboxLoading ? (
                                <>
                                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                  Calculating delta...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  Run Comparative Delta
                                </>
                              )}
                            </button>

                            {sandboxError && (
                              <p className="text-xs font-semibold text-rose-600 flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" /> {sandboxError}</p>
                            )}

                            {/* Comparison results */}
                            {sandboxPrediction && (
                              <div className="border border-slate-150 bg-slate-50/50 rounded-xl p-3.5 space-y-2.5">
                                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider pb-1.5 border-b border-slate-200">
                                  ADMET Optimization Shift (Original vs Modified)
                                </div>
                                <div className="space-y-2.5 text-xs font-bold text-slate-700">
                                  
                                  {/* MW comparison */}
                                  <div className="flex justify-between items-center">
                                    <span className="text-slate-450 font-medium font-sans">Mol Weight</span>
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                      <span className="text-slate-400 font-medium">{selectedPrediction.molecular_weight}</span>
                                      <span className="text-slate-350">→</span>
                                      <span className="text-slate-800 font-extrabold">{sandboxPrediction.molecular_weight}</span>
                                      {(() => {
                                        const diff = sandboxPrediction.molecular_weight - selectedPrediction.molecular_weight;
                                        if (diff === 0) return null;
                                        const color = sandboxPrediction.molecular_weight > 500 ? 'text-rose-600' : 'text-slate-500';
                                        return <span className={`text-[10px] font-extrabold ${color}`}>({diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)})</span>;
                                      })()}
                                    </div>
                                  </div>

                                  {/* LogP comparison */}
                                  <div className="flex justify-between items-center">
                                    <span className="text-slate-450 font-medium font-sans">LogP</span>
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                      <span className="text-slate-400 font-medium">{selectedPrediction.logp}</span>
                                      <span className="text-slate-350">→</span>
                                      <span className="text-slate-800 font-extrabold">{sandboxPrediction.logp}</span>
                                      {(() => {
                                        const diff = sandboxPrediction.logp - selectedPrediction.logp;
                                        if (diff === 0) return null;
                                        const isOriginalOptimal = selectedPrediction.logp >= 1.0 && selectedPrediction.logp <= 3.0;
                                        const isNewOptimal = sandboxPrediction.logp >= 1.0 && sandboxPrediction.logp <= 3.0;
                                        const color = isNewOptimal && !isOriginalOptimal ? 'text-emerald-600' : (!isNewOptimal && isOriginalOptimal ? 'text-rose-600' : 'text-slate-500');
                                        return <span className={`text-[10px] font-extrabold ${color}`}>({diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)})</span>;
                                      })()}
                                    </div>
                                  </div>

                                  {/* Absorption comparison */}
                                  <div className="flex justify-between items-center">
                                    <span className="text-slate-450 font-medium font-sans">Absorption</span>
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                      <span className="text-slate-400 font-medium">{Math.round(selectedPrediction.absorption * 100)}%</span>
                                      <span className="text-slate-350">→</span>
                                      <span className="text-slate-800 font-extrabold">{Math.round(sandboxPrediction.absorption * 100)}%</span>
                                      {(() => {
                                        const diff = Math.round((sandboxPrediction.absorption - selectedPrediction.absorption) * 100);
                                        if (diff === 0) return null;
                                        const color = diff > 0 ? 'text-emerald-600' : 'text-rose-600';
                                        return <span className={`text-[10px] font-extrabold ${color}`}>({diff > 0 ? `+${diff}%` : `${diff}%`})</span>;
                                      })()}
                                    </div>
                                  </div>

                                  {/* Toxicity comparison */}
                                  <div className="flex justify-between items-center">
                                    <span className="text-slate-450 font-medium font-sans">Toxicity Risk</span>
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                      <span className="text-slate-400 font-medium">{Math.round(selectedPrediction.toxicity * 100)}%</span>
                                      <span className="text-slate-350">→</span>
                                      <span className="text-slate-800 font-extrabold">{Math.round(sandboxPrediction.toxicity * 100)}%</span>
                                      {(() => {
                                        const diff = Math.round((sandboxPrediction.toxicity - selectedPrediction.toxicity) * 100);
                                        if (diff === 0) return null;
                                        const color = diff < 0 ? 'text-emerald-600' : 'text-rose-600';
                                        return <span className={`text-[10px] font-extrabold ${color}`}>({diff > 0 ? `+${diff}%` : `${diff}%`})</span>;
                                      })()}
                                    </div>
                                  </div>

                                </div>
                              </div>
                            )}

                          </div>
                        </div>
                      )}

                    </div>

                  </div>

                </motion.div>
              )}
            </div>
          )}

          {/* TAB 2: PROJECT DATABASE */}
          {activeTab === 'projects' && (
            <div className="max-w-[1400px] mx-auto space-y-6">
              <div className="glass-panel rounded-2xl p-6 shadow-premium bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4.5 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                      <Database className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">Project Screening Database</h3>
                      <p className="text-xs font-semibold text-slate-400 mt-0.5">Explore the historic catalog of screened molecules</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button onClick={exportToCSV} disabled={history.length === 0} className="flex items-center gap-2 text-xs font-bold text-slate-650 hover:text-slate-900 bg-white border border-slate-200 rounded-xl px-4 py-2.5 transition shadow-sm active:scale-95 disabled:opacity-50">
                      <FileDown className="h-4.5 w-4.5" /> Export Data Catalog
                    </button>
                    <button onClick={fetchHistory} className="flex items-center gap-2 text-xs font-bold text-slate-650 hover:text-slate-900 bg-white border border-slate-200 rounded-xl px-4 py-2.5 transition shadow-sm active:scale-95">
                      <RefreshCw className="h-4 w-4" /> Refresh Sync
                    </button>
                  </div>
                </div>

                {history.length > 0 ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          <th className="py-4 pl-5">Project Title</th>
                          <th className="py-4">Compound SMILES</th>
                          <th className="py-4 text-center">Score</th>
                          <th className="py-4 pr-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-slate-650">
                        {history.map((record, i) => {
                          const score = record.absorption - record.toxicity * 1.5;
                          const scoreNormalized = Math.max(0, Math.min(100, (score + 1) * 50)).toFixed(1);
                          return (
                            <tr key={i} className="group hover:bg-slate-50/30 transition duration-150">
                              <td className="py-4 pl-5 font-sans font-bold text-slate-800">{record.project_name || 'Generic Screening'}</td>
                              <td className="py-4 max-w-[280px] truncate text-slate-450 font-medium" title={record.smiles}>{record.smiles}</td>
                              <td className="py-4 text-center font-extrabold text-blue-600">{scoreNormalized}</td>
                              <td className="py-4 pr-5 text-right font-sans">
                                <button
                                  onClick={() => {
                                    setSmiles(record.smiles);
                                    setActiveTab('new_experiment');
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-100 px-3.5 py-1.5 text-xs font-bold text-blue-650 hover:bg-blue-600 hover:text-white transition"
                                >
                                  Load Candidate <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-350 py-16 text-center">
                    <Database className="h-10 w-10 text-slate-350 animate-pulse" />
                    <span className="mt-4 text-sm font-extrabold text-slate-500">No molecule catalog records found</span>
                    <p className="mt-1 max-w-sm text-xs text-slate-400 font-semibold">Initiate a screening experiment to populate the data repository.</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
