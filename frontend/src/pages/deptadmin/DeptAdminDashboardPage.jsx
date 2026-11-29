import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import client from '../../api/client';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users2,
  ArrowUpRight,
  RefreshCw,
  Building2,
  Calendar,
  Layers,
  MapPin,
  Wrench,
  AlertCircle
} from 'lucide-react';

export default function DeptAdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await client.get('/api/department-admin/dashboard');
      setData(res.data);
    } catch (err) {
      console.error('Failed to load department dashboard:', err);
      setError('Could not retrieve department metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="w-10 h-10 border-4 border-[#005C66]/20 border-t-[#005C66] rounded-full animate-spin" />
        <span className="text-xs uppercase tracking-wider text-slate-500 font-mono">Loading Department Command Center...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="w-5 h-5 text-rose-500" />
            <span className="text-sm font-semibold">{error}</span>
          </div>
          <button
            onClick={fetchDashboard}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const counts = data?.counts || data?.stats || {};
  const dept = data?.department || {};
  const inProgress = (data?.inProgressWorkOrders && data.inProgressWorkOrders.length > 0)
    ? data.inProgressWorkOrders
    : (data?.recentReports || []).filter(r => r.status === 'in_progress');
  const flagged = (data?.flaggedForReview && data.flaggedForReview.length > 0)
    ? data.flaggedForReview
    : (data?.recentReports || []).filter(r => r.needsReview || r.status === 'needs_review');

  return (
    <div className="space-y-6 sm:space-y-8">
      
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B2027] tracking-tight flex items-center space-x-3">
            <span>{dept.name || 'Department'} Operations Hub</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#E5F7F3] border border-[#BDEEE3] text-[#00796B]">
              SLA: {dept.slaHours || 48}h
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Dispatch triage, field repair work orders, and resolution audit stream.
          </p>
        </div>

        <button
          onClick={fetchDashboard}
          className="inline-flex items-center space-x-2 px-3.5 sm:px-4 py-2 rounded-xl bg-white border border-[#CEE7E2] hover:bg-[#F2FBF9] text-[#053B42] text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#005C66]" />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Assigned */}
        <div className="bg-white/95 backdrop-blur-xs border border-[#D5EFEA] p-5 rounded-2xl relative overflow-hidden group hover:border-[#BCEEE5] transition-all shadow-xs shadow-teal-900/5">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Assigned Reports</span>
            <div className="w-8 h-8 rounded-lg bg-[#E6F8F5] border border-[#BDEEE7] flex items-center justify-center text-[#00897B]">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#0B2027] tracking-tight">{counts.total || counts.totalAssigned || 0}</div>
          <div className="mt-2 text-[11px] text-slate-500">
            Civic issues routed to this department
          </div>
        </div>

        {/* Pending Triage */}
        <div className="bg-white/95 backdrop-blur-xs border border-[#D5EFEA] p-5 rounded-2xl relative overflow-hidden group hover:border-[#BCEEE5] transition-all shadow-xs shadow-teal-900/5">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Triage</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#0B2027] tracking-tight">{counts.pending || counts.newReports || 0}</div>
          <div className="mt-2 text-[11px] text-amber-700 font-semibold">
            {counts.pending > 0 ? 'Awaiting crew dispatch' : 'Queue clear'}
          </div>
        </div>

        {/* In-Progress Work Orders */}
        <div className="bg-white/95 backdrop-blur-xs border border-[#D5EFEA] p-5 rounded-2xl relative overflow-hidden group hover:border-[#BCEEE5] transition-all shadow-xs shadow-teal-900/5">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">In-Progress Repairs</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#0B2027] tracking-tight">{counts.inProgress || counts.inProgressReports || 0}</div>
          <div className="mt-2 text-[11px] text-sky-700 font-medium">
            Active repair teams on site
          </div>
        </div>

        {/* Resolved Complaints */}
        <div className="bg-white/95 backdrop-blur-xs border border-[#D5EFEA] p-5 rounded-2xl relative overflow-hidden group hover:border-[#BCEEE5] transition-all shadow-xs shadow-teal-900/5">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Resolved Issues</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#0B2027] tracking-tight">{counts.resolved || counts.resolvedReports || 0}</div>
          <div className="mt-2 text-[11px] text-emerald-700 font-semibold">
            Verified with photo proof
          </div>
        </div>

      </div>

      {/* Two Column Section: Active Work Orders & Needs Review */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Active Work Orders */}
        <div className="lg:col-span-2 bg-white border border-[#D5EFEA] rounded-2xl p-6 shadow-xs shadow-teal-900/5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E2F1EE]">
            <div>
              <h2 className="text-sm font-bold text-[#0B2027] uppercase tracking-wider flex items-center space-x-2">
                <Wrench className="w-4 h-4 text-[#00897B]" />
                <span>Active Field Work Orders</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Issues currently under repair by field maintenance crews</p>
            </div>
            <Link
              to="/dept-admin/in-progress"
              className="text-xs text-[#00897B] hover:text-[#005C66] font-semibold flex items-center gap-1"
            >
              <span>View All Work Orders</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="space-y-3">
            {inProgress.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No work orders currently in progress.
              </div>
            ) : (
              inProgress.slice(0, 4).map((item) => (
                <div key={item._id} className="p-4 rounded-xl bg-[#F8FCFB] border border-[#D5EFEA] flex items-center justify-between hover:border-[#BCEEE5] hover:bg-[#F0FAF7] transition-all">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-[#00897B] font-bold text-xs">{item.id || item.reportId || String(item._id).slice(-6)}</span>
                      <span className="font-semibold text-[#0B2027] text-xs">{item.type || item.category}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-[11px] text-slate-500">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span className="truncate max-w-xs">{typeof item.address === "string" ? item.address : (item.location?.address || "GPS Location")}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                      IN PROGRESS
                    </span>
                    <Link
                      to={`/dept-admin/in-progress`}
                      className="px-3 py-1 rounded-lg bg-white border border-[#CEE7E2] hover:bg-[#F2FBF9] text-[#053B42] text-xs font-semibold shadow-2xs transition-colors"
                    >
                      Update
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Flagged / Triage Queue */}
        <div className="bg-white border border-[#D5EFEA] rounded-2xl p-6 shadow-xs shadow-teal-900/5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E2F1EE]">
              <h2 className="text-sm font-bold text-[#0B2027] uppercase tracking-wider flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Flagged Triage Queue</span>
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                {flagged.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Reports requiring manual inspection or low AI confidence verification.
            </p>

            <div className="space-y-3">
              {flagged.slice(0, 3).map((item) => (
                <div key={item._id} className="p-3 rounded-xl bg-[#F8FCFB] border border-[#D5EFEA] text-xs">
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-semibold text-[#0B2027] truncate">{item.type || item.category}</span>
                    <span className="font-mono text-amber-600 font-bold text-[10px]">{Math.round((item.confidence || 0) * 100)}%</span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{typeof item.address === "string" ? item.address : (item.location?.address || "Location detected")}</p>
                </div>
              ))}
              {flagged.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-500">
                  No reports flagged for manual review.
                </div>
              )}
            </div>
          </div>

          <Link
            to="/dept-admin/reports"
            className="mt-4 block text-center py-2.5 rounded-xl bg-[#005C66] hover:bg-[#004B53] text-xs font-bold text-white transition-colors shadow-xs"
          >
            Review All Department Reports &rarr;
          </Link>
        </div>

      </div>

    </div>
  );
}
