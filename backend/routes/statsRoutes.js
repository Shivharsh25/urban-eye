/**
 * Statistics & Command Center Metrics Routes
 * - GET /api/stats/summary (Admin only)
 */

const express = require('express');
const router = express.Router();

const db = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

router.get('/summary', requireAuth, requireAdmin, async (req, res) => {
  try {
    const summary = await db.getStatsSummary();
    return res.json(summary);
  } catch (err) {
    console.error('[Stats API] Summary error:', err);
    return res.status(500).json({ error: 'Failed to compute stats summary.' });
  }
});

/**
 * GET /api/stats/public-summary & /api/stats/overview
 * Real-time publicly accessible metrics for login & landing portal
 */
router.get(['/public-summary', '/overview'], async (req, res) => {
  try {
    const [citizensCount, resolvedCount, totalCount] = await Promise.all([
      db.User.countDocuments({ role: { $in: ['user', 'citizen'] } }),
      db.Detection.countDocuments({ status: 'resolved' }),
      db.Detection.countDocuments()
    ]);
    
    return res.json({
      activeCitizens: citizensCount,
      activeUsers: citizensCount,
      issuesResolved: resolvedCount,
      resolvedCount: resolvedCount,
      totalReports: totalCount
    });
  } catch (err) {
    console.error('[Stats API] Public summary error:', err);
    return res.status(500).json({ error: 'Failed to compute public summary.' });
  }
});

/**
 * GET /api/stats/user-summary
 * Personal stats for the citizen dashboard
 */
router.get('/user-summary', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const userObjectId = req.user._id ? req.user._id.toString() : null;
    
    // Find detections submitted by this user or where they are in reporterIds
    const dbDetections = await db.Detection.find({}).sort({ createdAt: -1 });
    const userReports = dbDetections.filter(d => {
      const sub = d.submittedBy ? String(d.submittedBy) : '';
      const rep = Array.isArray(d.reporterIds) ? d.reporterIds.map(String) : [];
      return (
        (userId && (sub === String(userId) || rep.includes(String(userId)))) ||
        (userObjectId && (sub === userObjectId || rep.includes(userObjectId)))
      );
    });
    
    const resolvedReports = userReports.filter(d => d.status === 'resolved');
    const inProgressReports = userReports.filter(d => d.status === 'in_progress');
    
    // Calculate civic reputation trust score based on report count and resolution
    // Starting trust score: 60 base for new citizen, +5 per verified submission, +10 per verified resolution, max 99
    let trustScore = userReports.length === 0 ? 0 : Math.min(99, 60 + (userReports.length * 5) + (resolvedReports.length * 10));
    
    return res.json({
      totalReports: userReports.length,
      resolvedReports: resolvedReports.length,
      inProgressReports: inProgressReports.length,
      trustScore,
      recentContributions: userReports.slice(0, 5)
    });
  } catch (err) {
    console.error('[Stats API] User summary error:', err);
    return res.status(500).json({ error: 'Failed to compute user summary.' });
  }
});

module.exports = router;
