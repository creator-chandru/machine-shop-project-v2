const express = require('express');
const router = express.Router();

const {
    saveOperatorObservationSheet,
    getOperatorObservationSheet,
    generateOperatorObservationPDF,
    getPendingObservationsForHof,
    signOperatorObservationHof,
    getHofUsers,
    getAdminObservationRecords,
    updateAdminObservationRecord
} = require('../controllers/operatorObservationSheetController.js');

// --- QF Values Controller Imports ---
const {
  getFormSettings,
  updateFormSettings,
  getFormQfHistory,
} = require('../controllers/QFController.js');

// ============================================================
// SAVE OPERATOR OBSERVATION SHEET
// ============================================================
router.post(
    '/operator-observation-sheet',
    saveOperatorObservationSheet
);

// ============================================================
// GET SAVED OPERATOR OBSERVATION SHEET DATA
// ============================================================
router.get(
    '/operator-observation-sheet',
    getOperatorObservationSheet
);

// ============================================================
// GENERATE PDF REPORT
// ============================================================
router.get(
    '/operator-observation-sheet/report',
    generateOperatorObservationPDF
);

// ============================================================
// GET PENDING OBSERVATIONS FOR HOF DASHBOARD
// ============================================================
router.get(
    '/operator-observation-sheet/pending/hof/:hofUsername',
    getPendingObservationsForHof
);

// ============================================================
// SIGN OPERATOR OBSERVATION (HOF)
// ============================================================
router.post(
    '/operator-observation-sheet/sign-hof',
    signOperatorObservationHof
);

// ============================================================
// GET HOF USERS (For Approved By Dropdown)
// ============================================================
router.get(
    '/users/hof',
    getHofUsers
);

// --- QF Values Routes ---
router.get('/qf-values', getFormSettings);
router.put('/qf-values', updateFormSettings);
router.get('/qf-values/history/:formName', getFormQfHistory);
//Admin editing endpoints
router.get('/operator-observation-sheet/admin/records', getAdminObservationRecords);
router.put('/operator-observation-sheet/admin/update', updateAdminObservationRecord);

module.exports = router;