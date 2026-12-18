const express = require('express');
const router = express.Router();

const {
  saveBreakdownIntimationReport,
  getBreakdownIntimationReports,
  getPePendingBreakdownReports,
  signPeBreakdownReport,
  generateBreakdownPdfReport,
  getAdminBreakdownRecords,
  updateAdminBreakdownRecord,
  getMaintenancePendingReports,
  getMaintenanceMonitorReports,
  getBreakdownIntimationReportById,
  updateBreakdownIntimationReport
} = require('../controllers/breakDownController.js');

// --- ADDED: QF Values Controller Imports ---
const {
  getFormSettings,
  updateFormSettings,
  getFormQfHistory,
} = require('../controllers/QFController.js');

// 1. Save or submit Breakdown Intimation Report
router.post('/breakdown-intimation-report', saveBreakdownIntimationReport);

// 2. Fetch records (with query params lineNo, machineNo, date, shift)
router.get('/breakdown-intimation-report', getBreakdownIntimationReports);

// 3. PE Pending Breakdown Reports
router.get('/breakdown-intimation-report/pe/:name', getPePendingBreakdownReports);

// 4. PE Sign/Approve Breakdown Report
router.post('/breakdown-intimation-report/sign-pe', signPeBreakdownReport);

// 5. PDF generation for review modal & download
router.get('/breakdown-intimation-report/report', generateBreakdownPdfReport);
//6. Admin FormEditor endpoints
router.get('/breakdown-intimation-report/admin/records', getAdminBreakdownRecords);
router.put('/breakdown-intimation-report/admin/update', updateAdminBreakdownRecord);
// --- ADDED: QF Values Routes ---
router.get('/qf-values', getFormSettings);
router.put('/qf-values', updateFormSettings);
router.get('/qf-values/history/:formName', getFormQfHistory);
router.get('/breakdown-intimation-report/maintenance/pending', getMaintenancePendingReports);
router.get('/breakdown-intimation-report/maintenance/monitor', getMaintenanceMonitorReports);
router.get('/breakdown-intimation-report/:id', getBreakdownIntimationReportById);
router.put('/breakdown-intimation-report/:id', updateBreakdownIntimationReport);

module.exports = router;