import React, { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  MapPin, 
  Calendar, 
  Users, 
  Building2, 
  Mail, 
  ExternalLink, 
  CheckCircle2, 
  AlertTriangle, 
  Copy, 
  Check, 
  ShieldCheck, 
  Send,
  Trash2,
  Download,
  Edit3,
  Save,
  RotateCcw,
  FileText,
  Sparkles
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { generateReportPDF } from '../utils/pdfGenerator';
import { generateFormalComplaintLetter } from '../utils/formalReportTemplate';

export default function DetectionModal({ detection, onClose, onStatusUpdated }) {
  const { user, isAdmin } = useAuth();
  const { t } = useLanguage();
  const [currentDetection, setCurrentDetection] = useState(detection);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [isEditingReport, setIsEditingReport] = useState(false);
  const [editedReportText, setEditedReportText] = useState('');
  const [savingReport, setSavingReport] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const imageContainerRef = useRef(null);

  useEffect(() => {
    setCurrentDetection(detection);
    if (detection) {
      const initialText = (detection.reportText && detection.reportText.includes('FORMAL'))
        ? detection.reportText
        : generateFormalComplaintLetter({
            id: detection.id || detection._id,
            type: detection.type || 'pothole',
            severity: detection.severity || 'medium',
            address: detection.address,
            lat: detection.lat,
            lng: detection.lng,
            reportCount: detection.reportCount || 1,
            createdAt: detection.createdAt,
            assignedDepartment: detection.assignedDepartment
          });
      setEditedReportText(initialText);
    }
  }, [detection]);

  // Handle body overflow and escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (detection) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [detection, onClose]);

  if (!currentDetection || typeof document === 'undefined') return null;

  const handleDownloadPdf = async () => {
    if (!currentDetection) return;
    try {
      setDownloadingPdf(true);
      await generateReportPDF(currentDetection);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Failed to generate PDF report.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      setUpdatingStatus(true);
      const res = await client.patch(`/api/detections/${currentDetection.id || currentDetection._id}/status`, {
        status: newStatus
      });
      setCurrentDetection(res.data.detection);
      if (onStatusUpdated) onStatusUpdated(res.data.detection);
    } catch (err) {
      alert(`Failed to update status: ${err.response?.data?.error || err.message}`);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to completely delete this report? This action cannot be undone.")) return;
    
    try {
      setUpdatingStatus(true);
      await client.delete(`/api/detections/${currentDetection.id || currentDetection._id}`);
      onClose();
    } catch (err) {
      alert(`Failed to delete report: ${err.response?.data?.error || err.message}`);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const copyReportText = () => {
    const textToCopy = isEditingReport ? editedReportText : (currentDetection.reportText || editedReportText);
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveReportText = async () => {
    try {
      setSavingReport(true);
      const res = await client.patch(`/api/detections/${currentDetection.id || currentDetection._id}`, {
        reportText: editedReportText
      });
      setCurrentDetection(res.data.detection);
      if (onStatusUpdated) onStatusUpdated(res.data.detection);
      setIsEditingReport(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update report text:', err);
      alert('Failed to save changes to the report letter.');
    } finally {
      setSavingReport(false);
    }
  };

  const handleResetTemplate = () => {
    if (window.confirm('Reset this complaint letter back to the standard official formal template? Any manual edits will be overwritten.')) {
      const template = generateFormalComplaintLetter({
        id: currentDetection.id || currentDetection._id,
        type: currentDetection.type || 'pothole',
        severity: currentDetection.severity || 'medium',
        address: currentDetection.address,
        lat: currentDetection.lat,
        lng: currentDetection.lng,
        reportCount: currentDetection.reportCount || 1,
        createdAt: currentDetection.createdAt,
        assignedDepartment: currentDetection.assignedDepartment
      });
      setEditedReportText(template);
    }
  };

  const getModalSeverityColor = (sev) => {
    if (!sev) return 'text-cyan-400 bg-cyan-950/60 border-cyan-500/40';
    if (typeof sev === 'string' && sev.includes('%')) {
      const val = parseInt(sev, 10);
      if (val >= 70) return 'text-rose-400 bg-rose-950/60 border-rose-500/40';
      if (val >= 40) return 'text-amber-400 bg-amber-950/60 border-amber-500/40';
      return 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40';
    }
    const colorMap = {
      high: 'text-rose-400 bg-rose-950/60 border-rose-500/40',
      medium: 'text-amber-400 bg-amber-950/60 border-amber-500/40',
      low: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40'
    };
    return colorMap[String(sev).toLowerCase()] || 'text-cyan-400 bg-cyan-950/60 border-cyan-500/40';
  };

  const severityColor = getModalSeverityColor(currentDetection.severity);

  return createPortal(
    <div 
      className="fixed inset-0 z-[99998] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
      style={{ minHeight: '100vh', width: '100%' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-4xl bg-slate-900/98 border border-slate-700/60 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden m-auto flex flex-col max-h-[92vh] glass-panel"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 bg-slate-950/70 gap-2">
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
            <span className="text-[10px] sm:text-xs font-mono px-2 sm:px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-cyan-400 font-bold shadow-inner shrink-0">
              #{String(currentDetection.id || currentDetection._id).slice(-6)}
            </span>
            <h3 className="text-sm sm:text-lg lg:text-xl font-bold text-slate-100 uppercase tracking-wide truncate">
              {currentDetection.type?.replace('_', ' ')} {t('incidentRecord', 'Record')}
            </h3>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 shadow-md transition-all active:scale-95 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{downloadingPdf ? t('generatingPdf', 'Exporting...') : t('downloadPdf', 'Export PDF')}</span>
              <span className="sm:hidden">{downloadingPdf ? '...' : t('downloadPdf', 'PDF')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto space-y-6 custom-scrollbar">
          
          {/* Top Section: Annotated Image + Quick Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* Annotated Image with Bounding Box Overlay */}
            <div className="md:col-span-7">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-black border border-slate-700/50 shadow-inner group">
                {currentDetection.imageUrl ? (
                  <div ref={imageContainerRef} className="relative w-full h-full">
                    <img 
                      src={currentDetection.imageUrl.startsWith('http') ? currentDetection.imageUrl : `https://urban-eye-wi2j.onrender.com${currentDetection.imageUrl}`} 
                      alt="Incident Evidence" 
                      className="w-full h-full object-cover"
                    />
                    {/* Visual Bounding Box Indicator */}
                    <div 
                      className="absolute border-2 border-cyan-400 bg-cyan-400/10 pointer-events-none rounded-sm transition-all"
                      style={{
                        top: '20%',
                        left: '20%',
                        width: '55%',
                        height: '55%'
                      }}
                    >
                      <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 text-[10px] font-mono font-bold uppercase shadow">
                        {currentDetection.type} ({(Number(currentDetection.confidence || 0.9) * 100).toFixed(0)}%)
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600 font-mono text-xs">
                    {t('noImageCaptured', 'NO IMAGE ASSET AVAILABLE')}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Metrics & Parameters */}
            <div className="md:col-span-5 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                
                {/* Severity Card */}
                <div className={`p-3 rounded-xl border flex items-center justify-between ${severityColor}`}>
                  <span className="text-xs font-bold font-mono">{t('severityLevel', 'SEVERITY LEVEL')}</span>
                  <span className="text-sm font-black uppercase tracking-wider">{t(currentDetection.severity, currentDetection.severity)}</span>
                </div>

                {/* Status Card */}
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 flex items-center justify-between">
                  <span className="text-xs font-bold font-mono text-slate-400">{t('incidentStatus', 'INCIDENT STATUS')}</span>
                  <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    {t(currentDetection.status, currentDetection.status)}
                  </span>
                </div>

                {/* Report Count (Community Surge) */}
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold font-mono text-slate-400">{t('citizenReportsCount', 'CITIZEN REPORTS')}</span>
                  </div>
                  <span className="text-sm font-bold text-slate-100 font-mono">
                    {currentDetection.reportCount || 1} {t('verifiedReports', 'verified reports')}
                  </span>
                </div>

                {/* Department Info */}
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Building2 className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold font-mono text-slate-400">{t('assignedDept', 'ASSIGNED DEPT')}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-200">
                    {currentDetection.assignedDepartment || 'Municipal Operations'}
                  </span>
                </div>

              </div>

              {/* Timestamp */}
              <div className="text-[11px] text-slate-400 font-mono flex items-center space-x-1.5 pt-2 border-t border-slate-800">
                <Calendar className="w-3.5 h-3.5" />
                <span>{t('dateReported', 'Detected')}: {new Date(currentDetection.createdAt).toLocaleString()}</span>
              </div>
            </div>

          </div>

          {/* Official Municipal Resolution Proof Badge (If Resolved) */}
          {(currentDetection.status === 'resolved' || currentDetection.resolutionProof) && (
            <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/60 to-teal-950/40 border border-emerald-500/40 shadow-lg space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
                    <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-300 font-mono uppercase tracking-wider flex items-center gap-1.5">
                      <span>MUNICIPAL RESOLUTION VERIFIED</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    </h4>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {currentDetection.resolutionProof?.notes || 'Infrastructure defect remediated by municipal maintenance crew.'}
                    </p>
                  </div>
                </div>

                <div className="text-right hidden sm:block">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block font-mono">Verified On</span>
                  <span className="text-xs font-semibold text-emerald-300">
                    {new Date(currentDetection.resolutionProof?.verifiedAt || currentDetection.updatedAt || currentDetection.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* After Photo Proof if available */}
              {currentDetection.resolutionProof?.afterPhotoUrl && (
                <div className="pt-2 border-t border-emerald-500/20">
                  <p className="text-[11px] font-bold text-emerald-400 mb-2 font-mono uppercase">Resolution Photographic Proof:</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[10px] text-slate-400 font-mono block mb-1">Before:</span>
                      <img
                        src={currentDetection.imageUrl}
                        alt="Before"
                        className="w-full h-32 object-cover rounded-xl border border-slate-700"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-400 font-mono block mb-1">After (Resolved):</span>
                      <img
                        src={currentDetection.resolutionProof.afterPhotoUrl}
                        alt="After (Resolved)"
                        className="w-full h-32 object-cover rounded-xl border border-emerald-500/40"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Location & Address Bar */}
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-full bg-cyan-500/10 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 font-mono">{t('locationCoordinates', 'LOCATION & ADDRESS')}</p>
                <p className="text-sm text-slate-200 font-medium">{currentDetection.address}</p>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  LAT: {Number(currentDetection.lat).toFixed(6)} | LNG: {Number(currentDetection.lng).toFixed(6)}
                </p>
              </div>
            </div>

            <a
              href={`https://www.openstreetmap.org/?mlat=${currentDetection.lat}&mlon=${currentDetection.lng}#map=18/${currentDetection.lat}/${currentDetection.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-cyan-400 hover:text-cyan-300 bg-cyan-950/60 hover:bg-cyan-950 border border-cyan-500/30 transition-colors"
            >
              <span>{t('viewOnGoogleMaps', 'View on Map')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Verifiable Dispatch Email Preview Link (Nodemailer Ethereal) */}
          {currentDetection.dispatchPreviewUrl && (
            <div className="p-5 rounded-2xl bg-gradient-to-r from-cyan-950/40 to-blue-900/20 border border-cyan-500/30 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shadow-inner">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-cyan-300 font-mono">
                    {t('verifiableDispatchSent', 'VERIFIABLE DISPATCH EMAIL SENT')}
                  </h5>
                  <p className="text-xs text-slate-400">
                    Real email dispatched via Nodemailer Ethereal to {currentDetection.assignedDepartment}
                  </p>
                </div>
              </div>

              <a
                href={currentDetection.dispatchPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 shadow-md shadow-cyan-500/20 transition-all"
              >
                <span>{t('openEmailPreview', 'Open Email Preview')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Official Formal Grievance Complaint Letter (View & Edit Mode) */}
          <div className="p-5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3 shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                <h4 className="text-xs font-bold font-mono text-slate-200 uppercase tracking-wider">
                  {t('generatedComplaintLetter', 'Official Formal Municipal Grievance Letter')}
                </h4>
              </div>

              <div className="flex items-center gap-2">
                {saveSuccess && (
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 animate-fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('saved', 'Saved Successfully')}
                  </span>
                )}

                {!isEditingReport ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsEditingReport(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t('editLetter', 'Edit Letter')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={copyReportText}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition-colors shadow-sm"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? t('copied', 'Copied') : t('copyLetter', 'Copy Letter')}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleResetTemplate}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors"
                      title="Reset to standard formal template"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('resetOfficialTemplate', 'Reset Template')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditedReportText(currentDetection.reportText || '');
                        setIsEditingReport(false);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors"
                    >
                      {t('cancel', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={savingReport}
                      onClick={handleSaveReportText}
                      className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition-all shadow-md active:scale-95 disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingReport ? t('saving', 'Saving...') : t('saveFormalLetter', 'Save Letter')}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {isEditingReport ? (
              <div className="space-y-2">
                <p className="text-[11px] text-amber-400/90 font-medium">
                  ✏️ {t('editLetterHelp', 'You can edit any part of this formal complaint letter, add specific landmark notes, or adjust the problem description before exporting the PDF.')}
                </p>
                <textarea
                  value={editedReportText}
                  onChange={(e) => setEditedReportText(e.target.value)}
                  rows={15}
                  className="w-full p-4 rounded-xl bg-slate-900 border border-cyan-500/40 text-xs font-mono text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-500 leading-relaxed custom-scrollbar shadow-inner"
                  placeholder="Enter formal complaint letter text..."
                />
              </div>
            ) : (
              <pre className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed shadow-inner">
                {currentDetection.reportText || editedReportText}
              </pre>
            )}
          </div>

          {/* Admin-Only Status Triage Controls */}
          {isAdmin && (
            <div className="p-5 rounded-2xl bg-slate-950/60 border border-amber-500/30 shadow-inner">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <h5 className="text-xs font-bold text-amber-300 font-mono">
                    {t('adminStatusTriage', 'ADMINISTRATIVE STATUS TRIAGE')}
                  </h5>
                </div>
                <span className="text-[11px] text-slate-400">
                  Resolving triggers automatic citizen notification emails
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={updatingStatus || currentDetection.status === 'new'}
                  onClick={() => handleStatusChange('new')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    currentDetection.status === 'new'
                      ? 'bg-blue-600 text-white ring-2 ring-blue-400'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {t('markNew', 'Mark New')}
                </button>

                <button
                  type="button"
                  disabled={updatingStatus || currentDetection.status === 'assigned'}
                  onClick={() => handleStatusChange('assigned')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    currentDetection.status === 'assigned'
                      ? 'bg-cyan-600 text-white ring-2 ring-cyan-400'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {t('markAssigned', 'Mark Assigned')}
                </button>

                <button
                  type="button"
                  disabled={updatingStatus || currentDetection.status === 'resolved'}
                  onClick={() => handleStatusChange('resolved')}
                  className={`flex items-center space-x-1.5 px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                    currentDetection.status === 'resolved'
                      ? 'bg-emerald-600 text-white ring-2 ring-emerald-400'
                      : 'bg-emerald-600/80 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('markResolved', 'Mark Resolved (Notify All Reporters)')}</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <div>
            {(isAdmin || (currentDetection.reporterIds && currentDetection.reporterIds.includes(user?.id))) && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={handleDelete}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-bold text-rose-400 hover:text-white bg-rose-950/40 hover:bg-rose-600 border border-rose-500/30 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('deleteReport', 'Delete Report')}</span>
              </button>
            )}
          </div>
          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 shadow-md transition-all active:scale-95 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloadingPdf ? t('generatingPdf', 'Generating PDF...') : t('downloadPdfReport', 'Download Official PDF')}</span>
            </button>
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
            >
              {t('closeInspector', 'Close Inspector')}
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}
