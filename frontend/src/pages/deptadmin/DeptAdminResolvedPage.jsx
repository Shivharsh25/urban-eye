import React, { useState, useEffect } from 'react';
import client from '../../api/client';
import {
  CheckCircle2,
  Calendar,
  MapPin,
  RefreshCw,
  Search,
  Eye,
  Camera,
  Layers,
  X
} from 'lucide-react';

export default function DeptAdminResolvedPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);

  const fetchResolved = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await client.get('/api/department-admin/reports/resolved');
      setReports(res.data.reports || []);
    } catch (err) {
      console.error('Failed to load resolved reports:', err);
      setError('Could not retrieve resolved archive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResolved();
  }, []);

  const filteredReports = reports.filter((r) => {
    const q = searchQuery.toLowerCase();
    return (
      r.reportId?.toLowerCase().includes(q) ||
      r.category?.toLowerCase().includes(q) ||
      r.location?.address?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#0B2027] tracking-tight flex items-center space-x-2">
            <CheckCircle2 className="w-6 h-6 text-[#00897B]" />
            <span>Resolved Complaints Archive</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Historical registry of resolved civic infrastructure problems with before-and-after photo verification.
          </p>
        </div>

        <button
          onClick={fetchResolved}
          className="p-2.5 rounded-xl bg-white border border-[#D5EFEA] text-[#005C66] hover:bg-[#F2FBF9] hover:text-[#0B2027] shadow-xs transition-colors"
          title="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-3 rounded-2xl border border-[#D5EFEA] shadow-xs shadow-teal-900/5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search resolved reports..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F8FCFB] border border-[#D5EFEA] text-xs text-[#0B2027] placeholder-slate-400 focus:outline-none focus:border-[#00897B] focus:ring-1 focus:ring-[#00897B]/20"
          />
        </div>
        <div className="text-xs font-mono text-slate-500 pr-2">
          {filteredReports.length} resolved
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-16 text-center text-xs font-mono text-slate-500">
          Loading resolved complaints...
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500 bg-white border border-[#D5EFEA] rounded-2xl shadow-xs">
          No resolved complaints found matching criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredReports.map((report) => (
            <div
              key={report._id}
              className="bg-white border border-[#D5EFEA] rounded-2xl p-5 shadow-xs shadow-teal-900/5 flex flex-col justify-between hover:border-[#00897B]/40 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="font-mono text-[#00897B] font-bold text-xs">
                      {report.id || report.reportId || String(report._id).slice(-6)}
                    </span>
                    <h3 className="text-sm font-bold text-[#0B2027] mt-0.5">{report.type || report.category}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    RESOLVED
                  </span>
                </div>

                {/* Before / After side-by-side or thumbnail */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="relative rounded-lg overflow-hidden border border-[#D5EFEA] bg-slate-100 h-28">
                    {report.imageUrl ? (
                      <img src={report.imageUrl} alt="Before" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                        No photo
                      </div>
                    )}
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-[9px] text-white font-mono">
                      BEFORE
                    </span>
                  </div>

                  <div className="relative rounded-lg overflow-hidden border border-emerald-200 bg-emerald-50/40 h-28">
                    {report.resolutionProof?.afterImageUrl ? (
                      <img src={report.resolutionProof.afterImageUrl} alt="After" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-emerald-700 font-medium">
                        Work Verified
                      </div>
                    )}
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-emerald-800/80 text-[9px] text-emerald-100 font-mono">
                      AFTER
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 text-xs text-slate-500 mb-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{report.location?.address || 'Location on map'}</span>
                </div>

                {report.resolutionProof?.notes && (
                  <p className="text-xs text-slate-600 line-clamp-2 italic bg-[#F8FCFB] p-2.5 rounded-xl border border-[#D5EFEA]">
                    "{report.resolutionProof.notes}"
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[#D5EFEA] flex items-center justify-between text-xs text-slate-500">
                <span>{new Date(report.updatedAt || report.createdAt).toLocaleDateString()}</span>
                <button
                  onClick={() => setSelectedReport(report)}
                  className="px-2.5 py-1 rounded-lg bg-[#F0FAF7] border border-[#CEE7E2] text-[#005C66] hover:bg-[#005C66] hover:text-white transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 inline mr-1" />
                  <span>Dossier</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DETAIL MODAL */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-[#D5EFEA] rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#D5EFEA] mb-4">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#00897B] font-bold block">
                  Resolved Dossier &bull; {selectedReport.reportId || selectedReport._id}
                </span>
                <h2 className="text-lg font-bold text-[#0B2027]">{selectedReport.category}</h2>
              </div>
              <button onClick={() => setSelectedReport(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-600 font-semibold block mb-1">Citizen Submission</span>
                  {selectedReport.imageUrl ? (
                    <img src={selectedReport.imageUrl} alt="Before" className="w-full h-40 object-cover rounded-xl border border-[#D5EFEA]" />
                  ) : (
                    <div className="w-full h-40 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">No Image</div>
                  )}
                </div>
                <div>
                  <span className="text-emerald-700 font-semibold block mb-1">After Resolution Proof</span>
                  {selectedReport.resolutionProof?.afterImageUrl ? (
                    <img src={selectedReport.resolutionProof.afterImageUrl} alt="After" className="w-full h-40 object-cover rounded-xl border border-emerald-200" />
                  ) : (
                    <div className="w-full h-40 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">Verified by Inspector</div>
                  )}
                </div>
              </div>

              <div className="bg-[#F8FCFB] border border-[#D5EFEA] rounded-xl p-4 space-y-2">
                <div className="flex justify-between py-1 border-b border-[#D5EFEA]">
                  <span className="text-slate-500">Resolution Notes:</span>
                  <span className="text-[#0B2027] text-right font-medium max-w-xs">{selectedReport.resolutionProof?.notes || 'Completed standard repair protocol.'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#D5EFEA]">
                  <span className="text-slate-500">Location:</span>
                  <span className="text-[#0B2027] text-right max-w-xs">{selectedReport.location?.address}</span>
                </div>
                {selectedReport.resolutionProof?.resolvedAt && (
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Resolved At:</span>
                    <span className="text-[#00897B] font-mono">{new Date(selectedReport.resolutionProof.resolvedAt).toLocaleString()}</span>
                  </div>
                )}
              </div>

              <button
                onClick={() => setSelectedReport(null)}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

