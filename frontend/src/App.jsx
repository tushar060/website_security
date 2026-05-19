import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Shield, LayoutDashboard, PlusCircle, History, Upload } from 'lucide-react';
import Dashboard from './components/Dashboard';
import NewScan from './components/NewScan';
import ScanResults from './components/ScanResults';
import ReportUpload from './components/ReportUpload';

function App() {
  return (
    <Router>
      <div className="flex h-screen bg-gray-900 text-gray-100 font-sans">
        {/* Sidebar */}
        <aside className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col shadow-lg">
          <div className="p-6 flex items-center space-x-3 border-b border-gray-700">
            <Shield className="h-8 w-8 text-blue-500" />
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
              CampusSec
            </h1>
          </div>
          <nav className="flex-1 p-4 space-y-2">
            <Link to="/" className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-700 transition-colors">
              <LayoutDashboard className="h-5 w-5 text-gray-400" />
              <span>Dashboard</span>
            </Link>
            <Link to="/new-scan" className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-700 transition-colors">
              <PlusCircle className="h-5 w-5 text-gray-400" />
              <span>New Scan</span>
            </Link>
            <Link to="/scans" className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-700 transition-colors">
              <History className="h-5 w-5 text-gray-400" />
              <span>Scan History</span>
            </Link>
            <Link to="/upload" className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-700 transition-colors">
              <Upload className="h-5 w-5 text-gray-400" />
              <span>Upload Report</span>
            </Link>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-gray-900 p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/new-scan" element={<NewScan />} />
            <Route path="/scans" element={<Dashboard />} /> {/* Assuming Dashboard lists history too */}
            <Route path="/scan/:id" element={<ScanResults />} />
            <Route path="/upload" element={<ReportUpload />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
