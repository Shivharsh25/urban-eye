import React, { useState, useEffect } from 'react';
import client from '../../api/client';
import {
  FileText,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Eye,
  RefreshCw,
  Wrench,
  MapPin,
  X
} from 'lucide-react';

export default function DeptAdminReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Report Modal
  const [selectedReport, setSelectedReport] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError(null);
      const query = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await client.get(`/api/department-admin/reports${query}`);
      setReports(res.data.reports || []);
    } catch (err) {
      console.error('Failed to load reports:', err);
      setError('Could not retrieve department reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter]);

  const handleUpdateStatus = async (reportId, nextStatus) => {
    try {
      setStatusUpdating(true);
      await client.patch(`/api/department-admin/reports/${reportId}/status`, {
        status: nextStatus
      });
      fetchReports();
      if (selectedReport && selectedReport._id === reportId) {
        setSelectedReport(prev => ({ ...prev, status: nextStatus }));
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update report status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const filteredReports = reports.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const idStr = String(r.id || r.reportId || r._id || '');
    const typeStr = String(r.type || r.category || '');
    const addrStr = typeof r.address === 'string' ? r.address : String(r.location?.address || '');
    return (
      idStr.toLowerCase().includes(q) ||
      typeStr.toLowerCase().includes(q) ||
      addrStr.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#0B2027] tracking-tight flex items-center space-x-2">
            <FileText className="w-6 h-6 text-[#00897B]" />
            <span>Assigned Department Reports</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Complaints auto-routed to your department by AI detection and citizen submissions.
          </p>
        </div>

        <button
          onClick={fetchReports}
          className="inline-flex items-center space-x-2 px-3.5 sm:px-4 py-2 rounded-xl bg-white border border-[#CEE7E2] hover:bg-[#F2FBF9] text-[#053B42] text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
          title="Refresh"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#005C66]" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#D5EFEA] shadow-xs">
        
        {/* Status Filters */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All Reports' },
            { id: 'pending', label: 'Pending' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'resolved', label: 'Resolved' },
            { id: 'needs_review', label: 'Needs Review' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#003840] text-white shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#F2FBF9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search report ID, category..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#F8FCFB] border border-[#D5EFEA] text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#00897B]"
          />
        </div>
      </div>

      {/* Reports Table */}
      {loading ? (
        <div className="py-16 text-center text-xs font-mono text-slate-500">
          Loading assigned reports...
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500 bg-white border border-[#D5EFEA] rounded-2xl shadow-xs">
          No reports found matching criteria.
        </div>
      ) : (
        <div className="bg-white border border-[#D5EFEA] rounded-2xl overflow-hidden shadow-xs shadow-teal-900/5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4FAF8] text-[#005C66] uppercase text-[10px] font-bold tracking-wider border-b border-[#D5EFEA]">
                <tr>
                  <th className="py-3.5 px-4">Report ID</th>
                  <th className="py-3.5 px-4">Category & Confidence</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Submitted</th>
                  <th className="py-3.5 px-4 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F5F2]">
                {filteredReports.map((report) => {
                  const isResolved = report.status === 'resolved';
                  const isInProgress = report.status === 'in_progress';
                  const needsReview = report.needsReview || report.status === 'needs_review';

                  return (
                    <tr key={report._id} className="hover:bg-[#F2FBF9] transition-colors text-slate-800">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#00897B]">
                        {report.id || report.reportId || String(report._id).slice(-6)}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0B2027]">{report.type || report.category}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {Math.round((report.confidence || 0) * 100)}% conf
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[200px] truncate text-slate-600" title={typeof report.address === "string" ? report.address : report.location?.address}>
                        {typeof report.address === "string" ? report.address : (report.location?.address || "Location on map")}
                      </td>

                      <td className="py-3.5 px-4">
                        {needsReview ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Needs Review
                          </span>
                        ) : isResolved ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Resolved
                          </span>
                        ) : isInProgress ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                            In Progress
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            Pending
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-500">
                        {new Date(report.createdAt).toLocaleDateString()}
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-2">
                        {report.status === 'pending' && (
                          <button
                            onClick={() => handleUpdateStatus(report._id, 'in_progress')}
                            disabled={statusUpdating}
                            className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Dispatch Crew
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedReport(report)}
                          className="px-2.5 py-1 rounded-lg bg-[#E6F8F5] border border-[#BDEEE7] text-[#00796B] hover:bg-[#005C66] hover:text-white transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INSPECT MODAL */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white border border-[#D5EFEA] rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl relative max-h-[90vh] overflow-y-auto text-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2F1EE] mb-4">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#00897B] font-bold block">
                  Report ID: {selectedReport.id || selectedReport.reportId || selectedReport._id}
                </span>
                <h2 className="text-lg font-bold text-[#0B2027]">{selectedReport.type || selectedReport.category}</h2>
              </div>
              <button onClick={() => setSelectedReport(null)} className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {selectedReport.imageUrl && (
                <img
                  src={selectedReport.imageUrl}
                  alt="Issue photo"
                  className="w-full h-48 object-cover rounded-xl border border-[#D5EFEA] bg-slate-100"
                />
              )}

              <div className="bg-[#F8FCFB] border border-[#D5EFEA] rounded-xl p-4 space-y-2">
                <div className="flex justify-between py-1 border-b border-[#E2F1EE]">
                  <span className="text-slate-500">Current Status:</span>
                  <span className="font-bold uppercase text-[#00897B]">{selectedReport.status}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2F1EE]">
                  <span className="text-slate-500">Location:</span>
                  <span className="text-[#0B2027] font-semibold text-right max-w-xs">{typeof selectedReport.address === "string" ? selectedReport.address : (selectedReport.location?.address || "GPS")}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">AI Confidence:</span>
                  <span className="font-mono text-[#00897B] font-semibold">{Math.round((selectedReport.confidence || 0) * 100)}%</span>
                </div>
              </div>

              {/* Status Action Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[#E2F1EE]">
                {selectedReport.status !== 'in_progress' && selectedReport.status !== 'resolved' && (
                  <button
                    onClick={() => handleUpdateStatus(selectedReport._id, 'in_progress')}
                    className="px-4 py-2 rounded-xl bg-[#005C66] hover:bg-[#004B53] text-white font-bold transition-all shadow-xs cursor-pointer"
                  >
                    Set In Progress
                  </button>
                )}
                <button
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[#F2FBF9] text-[#053B42] border border-[#CEE7E2] font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
