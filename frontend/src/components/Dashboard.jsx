import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { ShieldAlert, CheckCircle, Activity, Server, ArrowRight } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const statsRes = await axios.get('http://localhost:5000/api/scans/dashboard/stats');
        setStats(statsRes.data);
        const scansRes = await axios.get('http://localhost:5000/api/scans');
        setScans(scansRes.data.slice(0, 5)); // Just latest 5
      } catch (err) {
        console.error('Failed to fetch dashboard data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="text-center mt-20 text-gray-400 animate-pulse">Loading dashboard...</div>;

  const severityData = stats ? [
    { name: 'Critical', value: stats.severityDistribution.critical, color: '#ef4444' },
    { name: 'High', value: stats.severityDistribution.high, color: '#f97316' },
    { name: 'Medium', value: stats.severityDistribution.medium, color: '#eab308' },
    { name: 'Low', value: stats.severityDistribution.low, color: '#3b82f6' },
    { name: 'Info', value: stats.severityDistribution.info, color: '#8b5cf6' },
  ].filter(d => d.value > 0) : [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-white">Dashboard Overview</h1>
        <Link to="/new-scan" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors">
          + Start New Scan
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-sm flex items-center space-x-4">
          <div className="bg-blue-500/20 p-4 rounded-full">
            <Server className="h-8 w-8 text-blue-500" />
          </div>
          <div>
            <p className="text-gray-400 text-sm font-medium">Total Scans</p>
            <p className="text-3xl font-bold text-white">{stats?.totalScans || 0}</p>
          </div>
        </div>
        
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-sm flex items-center space-x-4">
          <div className="bg-emerald-500/20 p-4 rounded-full">
            <Activity className="h-8 w-8 text-emerald-500" />
          </div>
          <div>
            <p className="text-gray-400 text-sm font-medium">Active Scans</p>
            <p className="text-3xl font-bold text-white">{stats?.activeScans || 0}</p>
          </div>
        </div>

        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-sm flex items-center space-x-4">
          <div className="bg-red-500/20 p-4 rounded-full">
            <ShieldAlert className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <p className="text-gray-400 text-sm font-medium">Total Vulnerabilities</p>
            <p className="text-3xl font-bold text-white">{stats?.totalVulnerabilities || 0}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart */}
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700">
          <h2 className="text-xl font-semibold text-white mb-4">Vulnerability Distribution</h2>
          <div className="h-64">
            {severityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {severityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#fff' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                No vulnerability data available
              </div>
            )}
          </div>
        </div>

        {/* Recent Scans Table */}
        <div className="bg-gray-800 p-6 rounded-xl border border-gray-700">
          <h2 className="text-xl font-semibold text-white mb-4">Recent Scans</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-gray-400 border-b border-gray-700">
                  <th className="pb-3 font-medium">Target</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Vulns</th>
                  <th className="pb-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {scans.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-4 text-center text-gray-500">No recent scans</td>
                  </tr>
                ) : (
                  scans.map(scan => (
                    <tr key={scan._id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                      <td className="py-3 text-sm text-gray-200 truncate max-w-xs">{scan.targetUrl}</td>
                      <td className="py-3 text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          scan.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                          scan.status === 'running' ? 'bg-blue-500/20 text-blue-400' :
                          scan.status === 'failed' ? 'bg-red-500/20 text-red-400' :
                          'bg-gray-500/20 text-gray-400'
                        }`}>
                          {scan.status}
                        </span>
                      </td>
                      <td className="py-3 text-sm font-medium text-gray-300">{scan.vulnerabilitiesFound}</td>
                      <td className="py-3">
                        <Link to={`/scan/${scan._id}`} className="text-blue-400 hover:text-blue-300">
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
