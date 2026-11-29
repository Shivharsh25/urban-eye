import React, { useState, useEffect } from 'react';
import client from '../../api/client';
import {
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  RefreshCw,
  Layers,
  Sparkles
} from 'lucide-react';

export default function DeptAdminAnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await client.get('/api/department-admin/analytics');
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
      setError('Could not retrieve analytics data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="py-24 text-center text-xs font-mono text-slate-500">
        Calculating department SLA compliance and resolution telemetry...
      </div>
    );
  }

  const breakdown = analytics?.categoryBreakdown || [];

  return (
    <div className="space-y-6 sm:space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#0B2027] tracking-tight flex items-center space-x-2">
            <BarChart3 className="w-6 h-6 text-[#00897B]" />
            <span>Department SLA & Resolution Analytics</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Performance indicators, SLA compliance percentages, and issue category resolution breakdown.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          className="p-2.5 rounded-xl bg-white border border-[#D5EFEA] text-[#005C66] hover:bg-[#F2FBF9] hover:text-[#0B2027] shadow-xs transition-colors"
          title="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Analytics KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D5EFEA] p-5 rounded-2xl shadow-xs shadow-teal-900/5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Total Assigned</span>
          <div className="text-3xl font-black text-[#0B2027]">{analytics?.totalAssigned || 0}</div>
          <div className="text-xs text-slate-500 mt-1">All time complaints</div>
        </div>

        <div className="bg-white border border-[#D5EFEA] p-5 rounded-2xl shadow-xs shadow-teal-900/5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Resolved Successfully</span>
          <div className="text-3xl font-black text-emerald-600">{analytics?.resolvedCount || 0}</div>
          <div className="text-xs text-slate-500 mt-1">Verified with proof</div>
        </div>

        <div className="bg-white border border-[#D5EFEA] p-5 rounded-2xl shadow-xs shadow-teal-900/5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Avg Resolution Time</span>
          <div className="text-3xl font-black text-sky-600">
            {analytics?.avgResolutionHours ?? 0} <span className="text-sm font-normal text-slate-500">hours</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">From triage to fix</div>
        </div>

        <div className="bg-white border border-[#D5EFEA] p-5 rounded-2xl shadow-xs shadow-teal-900/5">
          <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">SLA Compliance</span>
          <div className="text-3xl font-black text-[#00897B]">{analytics?.slaComplianceRate ?? 100}%</div>
          <div className="text-xs text-emerald-600 mt-1 font-semibold">
            {(analytics?.slaComplianceRate ?? 100) >= 90 ? '↑ Above benchmark' : '↓ Attention needed'}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="bg-white border border-[#D5EFEA] rounded-2xl p-6 shadow-xs shadow-teal-900/5">
        <h2 className="text-sm font-bold text-[#0B2027] uppercase tracking-wider mb-4 flex items-center space-x-2">
          <Layers className="w-4 h-4 text-[#00897B]" />
          <span>Category Resolution Efficiency</span>
        </h2>

        <div className="space-y-4">
          {breakdown.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No category resolution data available yet.
            </div>
          ) : (
            breakdown.map((item, idx) => {
              const percent = item.total > 0 ? Math.round((item.resolved / item.total) * 100) : 0;
              return (
                <div key={idx} className="bg-[#F8FCFB] border border-[#D5EFEA] rounded-xl p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-[#0B2027]">{item.category}</span>
                    <span className="text-xs font-mono text-[#00897B]">
                      {item.resolved} / {item.total} ({percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#00897B] to-emerald-500 rounded-full"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
}

