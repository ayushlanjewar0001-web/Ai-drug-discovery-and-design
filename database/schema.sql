-- SQL Schema for BioNova ADMET Table
-- Run this in your Supabase SQL Editor to initialize the database table.

-- Create the molecules table
CREATE TABLE IF NOT EXISTS molecules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    smiles TEXT NOT NULL,
    molecular_weight DOUBLE PRECISION NOT NULL,
    logp DOUBLE PRECISION NOT NULL,
    h_donors INTEGER NOT NULL,
    h_acceptors INTEGER NOT NULL,
    tpsa DOUBLE PRECISION NOT NULL,
    absorption DOUBLE PRECISION NOT NULL,
    distribution DOUBLE PRECISION NOT NULL,
    metabolism DOUBLE PRECISION NOT NULL,
    excretion DOUBLE PRECISION NOT NULL,
    toxicity DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security (RLS)
ALTER TABLE molecules ENABLE ROW LEVEL SECURITY;

-- Create Policies to allow public read/write access (suitable for local-first testing)
-- In a production environment, you should restrict these policies based on authenticated users.
CREATE POLICY "Allow public read access" ON molecules
    FOR SELECT USING (true);

CREATE POLICY "Allow public insert access" ON molecules
    FOR INSERT WITH CHECK (true);

-- Create index on SMILES and created_at to optimize history searches
CREATE INDEX IF NOT EXISTS idx_molecules_smiles ON molecules(smiles);
CREATE INDEX IF NOT EXISTS idx_molecules_created_at ON molecules(created_at DESC);
