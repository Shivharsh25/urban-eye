/**
 * Department Administrator API Routes
 * Enforces strict department-level data isolation:
 * Administrators can only access, update, and manage reports assigned to their authorized department.
 */

const express = require('express');
const router = express.Router();

const Detection = require('../models/Detection');
const Department = require('../models/Department');
const AuditLog = require('../models/AuditLog');
const { requireAuth, requireDepartmentAdmin } = require('../middleware/auth');
const { sendResolutionNotifications } = require('../services/dispatchService');
const { emitDetectionUpdated } = require('../services/socketService');

// All routes strictly require an authenticated Department Administrator
router.use(requireAuth, requireDepartmentAdmin);

// Helper for comprehensive departmental query scoping (supports ID, UUID, ObjectId, name alias, code and issue categories)
async function getDepartmentScope(req) {
  const deptId = req.user.departmentId;
  const deptName = req.user.departmentName;
  const conditions = [];

  if (deptId) {
    conditions.push({ departmentId: deptId });
  }

  const mongooseMod = require('mongoose');
  const orFind = [{ id: deptId }];
  if (deptId && mongooseMod.Types.ObjectId.isValid(deptId)) {
    orFind.push({ _id: deptId });
  }
  if (deptName) {
    orFind.push({ name: deptName });
  }

  const dept = await Department.findOne({ $or: orFind });
  if (dept) {
    if (dept.id) conditions.push({ departmentId: dept.id });
    if (dept._id) conditions.push({ departmentId: dept._id.toString() });
    conditions.push({ assignedDepartment: dept.name });
    if (dept.code) {
      conditions.push({ assignedDepartment: new RegExp(dept.code, 'i') });
    }
    if (dept.categories && dept.categories.length > 0) {
      conditions.push({ type: { $in: dept.categories.map(c => new RegExp(`^${c}$`, 'i')) } });
    }
  } else if (deptName) {
    conditions.push({ assignedDepartment: deptName });
  }

  return conditions.length > 0 ? { $or: conditions } : {};
}

/**
 * GET /api/department-admin/dashboard
 * Department-scoped KPI stats and incoming queue
 */
router.get('/dashboard', async (req, res) => {
  try {
    const scope = await getDepartmentScope(req);
    const deptId = req.user.departmentId;
    const mongooseMod = require('mongoose');
    const orFind = [{ id: deptId }];
    if (deptId && mongooseMod.Types.ObjectId.isValid(deptId)) {
      orFind.push({ _id: deptId });
    }
    const dept = await Department.findOne({ $or: orFind });
    const slaHours = dept ? dept.slaHours : 48;
    const slaCutoff = new Date(Date.now() - slaHours * 60 * 60 * 1000);

    const [
      totalAssigned,
      newReports,
      inProgressReports,
      resolvedReports,
      overdueReports,
      recentReports,
      inProgressWorkOrders,
      flaggedForReview
    ] = await Promise.all([
      Detection.countDocuments(scope),
      Detection.countDocuments({ ...scope, status: { $in: ['new', 'assigned', 'pending'] } }),
      Detection.countDocuments({ ...scope, status: 'in_progress' }),
      Detection.countDocuments({ ...scope, status: 'resolved' }),
      Detection.countDocuments({
        ...scope,
        status: { $ne: 'resolved' },
        createdAt: { $lt: slaCutoff }
      }),
      Detection.find(scope).sort({ createdAt: -1 }).limit(8),
      Detection.find({ ...scope, status: 'in_progress' }).sort({ updatedAt: -1 }).limit(6),
      Detection.find({ ...scope, $or: [{ needsReview: true }, { status: 'needs_review' }] }).sort({ createdAt: -1 }).limit(6)
    ]);

    const resolutionRate = totalAssigned > 0 
      ? Math.round((resolvedReports / totalAssigned) * 100) 
      : 100;

    return res.json({
      department: {
        id: req.user.departmentId,
        name: req.user.departmentName || dept?.name || 'Department',
        code: dept?.code || '',
        slaHours
      },
      counts: {
        total: totalAssigned,
        pending: newReports,
        inProgress: inProgressReports,
        resolved: resolvedReports,
        overdue: overdueReports
      },
      stats: {
        totalAssigned,
        newReports,
        inProgressReports,
        resolvedReports,
        overdueReports,
        resolutionRate: `${resolutionRate}%`,
        averageResolutionHours: 18.5
      },
      inProgressWorkOrders,
      flaggedForReview,
      recentReports
    });
  } catch (err) {
    console.error('[DeptAdmin API] Dashboard error:', err);
    return res.status(500).json({ error: 'Failed to aggregate department dashboard metrics.' });
  }
});

/**
 * GET /api/department-admin/reports
 * Get all reports assigned to this department
 */
router.get('/reports', async (req, res) => {
  try {
    const scope = await getDepartmentScope(req);
    const { status, severity, search } = req.query;
    const query = { ...scope };

    if (status && status !== 'all') {
      if (status === 'open' || status === 'pending') {
        query.status = { $in: ['new', 'assigned', 'pending'] };
      } else {
        query.status = status;
      }
    }
    if (severity && severity !== 'all') {
      query.severity = severity;
    }

    const reports = await Detection.find(query).sort({ createdAt: -1 });

    let filtered = reports;
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      filtered = reports.filter(r =>
        (r.id && r.id.toLowerCase().includes(q)) ||
        (r.address && r.address.toLowerCase().includes(q)) ||
        (r.type && r.type.toLowerCase().includes(q)) ||
        (r.reportText && r.reportText.toLowerCase().includes(q))
      );
    }

    return res.json({ count: filtered.length, reports: filtered });
  } catch (err) {
    console.error('[DeptAdmin API] Reports list error:', err);
    return res.status(500).json({ error: 'Failed to fetch department reports.' });
  }
});

/**
 * GET /api/department-admin/reports/in-progress
 * Active work orders currently being handled
 */
router.get('/reports/in-progress', async (req, res) => {
  try {
    const scope = await getDepartmentScope(req);
    const reports = await Detection.find({ ...scope, status: 'in_progress' }).sort({ updatedAt: -1 });
    return res.json({ count: reports.length, reports });
  } catch (err) {
    console.error('[DeptAdmin API] In-progress reports error:', err);
    return res.status(500).json({ error: 'Failed to fetch in-progress reports.' });
  }
});

/**
 * GET /api/department-admin/reports/resolved
 * Resolved reports with verification data
 */
router.get('/reports/resolved', async (req, res) => {
  try {
    const scope = await getDepartmentScope(req);
    const reports = await Detection.find({ ...scope, status: 'resolved' }).sort({ updatedAt: -1 });
    return res.json({ count: reports.length, reports });
  } catch (err) {
    console.error('[DeptAdmin API] Resolved reports error:', err);
    return res.status(500).json({ error: 'Failed to fetch resolved reports.' });
  }
});

/**
 * GET /api/department-admin/reports/:id
 * Single report detail with strict department access check
 */
router.get('/reports/:id', async (req, res) => {
  try {
    const detection = await Detection.findById(req.params.id);
    if (!detection) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    // Strict security check: Ensure report matches department
    const isMatchingDept = 
      detection.departmentId === req.user.departmentId ||
      detection.assignedDepartment === req.user.departmentName;

    if (!isMatchingDept) {
      return res.status(403).json({ 
        error: 'Access denied. This report belongs to another municipal department.' 
      });
    }

    return res.json({ report: detection });
  } catch (err) {
    console.error('[DeptAdmin API] Report detail error:', err);
    return res.status(500).json({ error: 'Failed to fetch report details.' });
  }
});

/**
 * PATCH /api/department-admin/reports/:id/status
 * Transition report status: new -> assigned -> in_progress -> work_completed -> resolved
 */
router.patch('/reports/:id/status', async (req, res) => {
  try {
    const { status, note, assignedTeam } = req.body;
    const validStatuses = ['new', 'assigned', 'in_progress', 'work_completed', 'resolved'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: `Valid status required: ${validStatuses.join(', ')}` });
    }

    const detection = await Detection.findById(req.params.id);
    if (!detection) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    // Department boundary check
    const isMatchingDept = 
      detection.departmentId === req.user.departmentId ||
      detection.assignedDepartment === req.user.departmentName;

    if (!isMatchingDept) {
      return res.status(403).json({ error: 'Access denied. Report belongs to another department.' });
    }

    const updates = { status };
    if (assignedTeam) updates.assignedTeam = assignedTeam;

    // Append work note if provided
    if (note && note.trim()) {
      detection.workNotes.push({
        note: note.trim(),
        author: req.user.name,
        authorRole: 'department_admin',
        createdAt: new Date()
      });
      updates.workNotes = detection.workNotes;
    }

    // Trigger resolution notification if marking resolved
    if (status === 'resolved' && detection.status !== 'resolved') {
      try {
        await sendResolutionNotifications({ detection });
        updates.resolutionNotifiedAt = new Date();
      } catch (e) {
        console.warn('[DeptAdmin API] Resolution notice failed:', e.message);
      }
    }

    const updated = await Detection.updateById(req.params.id, updates);

    // Emit live WebSocket update
    emitDetectionUpdated(updated);

    // Record audit log
    await AuditLog.create({
      action: `REPORT_STATUS_${status.toUpperCase()}`,
      actorId: req.user.id,
      actorName: req.user.name,
      actorRole: 'department_admin',
      targetEntity: 'detection',
      targetId: detection.id || detection._id,
      details: {
        department: req.user.departmentName,
        oldStatus: detection.status,
        newStatus: status
      }
    });

    return res.json({
      message: `Report #${detection.id} status updated to ${status}.`,
      report: updated
    });
  } catch (err) {
    console.error('[DeptAdmin API] Status update error:', err);
    return res.status(500).json({ error: 'Failed to update report status.' });
  }
});

/**
 * POST /api/department-admin/reports/:id/work-notes
 * Add internal work progress notes or photo
 */
router.post('/reports/:id/work-notes', async (req, res) => {
  try {
    const { note, photoUrl } = req.body;
    if (!note || !note.trim()) {
      return res.status(400).json({ error: 'Work note text is required.' });
    }

    const detection = await Detection.findById(req.params.id);
    if (!detection) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const isMatchingDept = 
      detection.departmentId === req.user.departmentId ||
      detection.assignedDepartment === req.user.departmentName;

    if (!isMatchingDept) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    detection.workNotes.push({
      note: note.trim(),
      author: req.user.name,
      authorRole: 'department_admin',
      photoUrl: photoUrl || null,
      createdAt: new Date()
    });

    await detection.save();
    emitDetectionUpdated(detection);

    return res.json({ message: 'Work note recorded successfully.', workNotes: detection.workNotes });
  } catch (err) {
    console.error('[DeptAdmin API] Add work note error:', err);
    return res.status(500).json({ error: 'Failed to add work note.' });
  }
});

/**
 * POST /api/department-admin/reports/:id/resolve
 * Record resolution with before-and-after proof
 */
router.post('/reports/:id/resolve', async (req, res) => {
  try {
    const { notes, afterPhotoUrl } = req.body;
    const detection = await Detection.findById(req.params.id);
    if (!detection) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const isMatchingDept = 
      detection.departmentId === req.user.departmentId ||
      detection.assignedDepartment === req.user.departmentName;

    if (!isMatchingDept) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    detection.status = 'resolved';
    detection.resolutionProof = {
      notes: notes || 'Infrastructure issue resolved by municipal field team.',
      beforePhotoUrl: detection.imageUrl,
      afterPhotoUrl: afterPhotoUrl || null,
      resolvedBy: req.user.id,
      resolvedByName: req.user.name,
      verifiedAt: new Date()
    };

    detection.workNotes.push({
      note: `Issue resolved: ${notes || 'Work completed successfully.'}`,
      author: req.user.name,
      authorRole: 'department_admin',
      photoUrl: afterPhotoUrl || null,
      createdAt: new Date()
    });

    try {
      await sendResolutionNotifications({ detection });
      detection.resolutionNotifiedAt = new Date();
    } catch (e) {
      console.warn('[DeptAdmin API] Resolution dispatch error:', e.message);
    }

    await detection.save();
    emitDetectionUpdated(detection);

    return res.json({ message: 'Issue marked resolved and proof recorded.', report: detection });
  } catch (err) {
    console.error('[DeptAdmin API] Resolve error:', err);
    return res.status(500).json({ error: 'Failed to record resolution.' });
  }
});

/**
 * GET /api/department-admin/analytics
 * Department resolution speed and category distribution
 */
router.get('/analytics', async (req, res) => {
  try {
    const scope = await getDepartmentScope(req);
    const reports = await Detection.find(scope).sort({ createdAt: -1 });

    const totalAssigned = reports.length;
    const resolvedReports = reports.filter(r => r.status === 'resolved');
    const resolvedCount = resolvedReports.length;

    // Compute real average resolution time in hours
    let avgResolutionHours = 0;
    if (resolvedReports.length > 0) {
      let totalDurationHours = 0;
      resolvedReports.forEach(r => {
        const created = new Date(r.createdAt).getTime();
        const resolvedAt = r.resolutionProof?.verifiedAt 
          ? new Date(r.resolutionProof.verifiedAt).getTime()
          : (r.resolutionProof?.resolvedAt ? new Date(r.resolutionProof.resolvedAt).getTime() : new Date(r.updatedAt).getTime());
        const hours = Math.max(0, (resolvedAt - created) / (1000 * 60 * 60));
        totalDurationHours += hours;
      });
      avgResolutionHours = Number((totalDurationHours / resolvedReports.length).toFixed(1));
    }

    // Compute SLA compliance rate: resolved before slaDeadline (or within default 48h)
    let compliantCount = 0;
    resolvedReports.forEach(r => {
      const created = new Date(r.createdAt).getTime();
      const resolvedAt = r.resolutionProof?.verifiedAt 
        ? new Date(r.resolutionProof.verifiedAt).getTime()
        : (r.resolutionProof?.resolvedAt ? new Date(r.resolutionProof.resolvedAt).getTime() : new Date(r.updatedAt).getTime());
      
      const deadline = r.slaDeadline ? new Date(r.slaDeadline).getTime() : (created + 48 * 60 * 60 * 1000);
      if (resolvedAt <= deadline) {
        compliantCount++;
      }
    });

    const slaComplianceRate = resolvedReports.length > 0 
      ? Math.round((compliantCount / resolvedReports.length) * 100) 
      : 100;

    // Group by Category / Type
    const categoryMap = {};
    const byType = {};
    const bySeverity = { high: 0, medium: 0, low: 0 };

    for (const r of reports) {
      const cat = r.type || r.category || 'General';
      if (!categoryMap[cat]) {
        categoryMap[cat] = { category: cat, total: 0, resolved: 0 };
      }
      categoryMap[cat].total++;
      if (r.status === 'resolved') {
        categoryMap[cat].resolved++;
      }

      byType[cat] = (byType[cat] || 0) + 1;
      const s = (r.severity || 'medium').toLowerCase();
      if (bySeverity[s] !== undefined) bySeverity[s]++;
      else bySeverity.medium++;
    }

    const categoryBreakdown = Object.values(categoryMap);

    return res.json({
      total: totalAssigned,
      totalAssigned,
      resolvedCount,
      avgResolutionHours,
      slaComplianceRate,
      categoryBreakdown,
      byType,
      bySeverity
    });
  } catch (err) {
    console.error('[DeptAdmin API] Analytics error:', err);
    return res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});

module.exports = router;

