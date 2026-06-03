import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'BioNova-ADMET AI — AI-Driven Drug Discovery Platform',
  description: 'A local-first, premium biotech SaaS platform for Graph Neural Network ADMET predictions and RDKit physicochemical screening.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
        <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 bg-grid-pattern bg-[size:40px_40px] text-slate-100">
          
          {/* Neon Background Decorative Blobs */}
          <div className="absolute -left-48 -top-48 -z-10 h-96 w-96 rounded-full bg-cyan-500/10 blur-[128px]" />
          <div className="absolute -right-48 top-1/4 -z-10 h-96 w-96 rounded-full bg-fuchsia-500/10 blur-[128px]" />
          <div className="absolute left-1/3 bottom-0 -z-10 h-[500px] w-[500px] rounded-full bg-indigo-500/5 blur-[150px]" />
          
          <main className="relative z-10 h-screen w-full flex flex-col">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
