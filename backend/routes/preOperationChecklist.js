const express = require('express');
const router = express.Router();

const {
  getMachineShopDetails,
  getMachineShopLineDetails,
  savePreOperationChecklist,
  getLatestMachineParams,
  getPreOperationRecord,
  generatePreOperationReport,
  getPreOperationQfHistory,
  getPreOperationRecordsByDateAndLine,
  updatePreOperationRecord
} = require('../controllers/preOperationChecklistController.js');

// ============================================================
// MACHINE SHOP MASTER DATA (SHOPS 1 TO 5)
// ============================================================
router.get('/machine-shop/:shopId/pre-operation-details', getMachineShopDetails);
router.get('/machine-shop/:shopId/pre-operation-details/:lineCode', getMachineShopLineDetails);

// ============================================================
// PRE-OPERATION CHECKLIST DATA & OPERATIONS
// ============================================================
router.post('/pre-operation-checklist', savePreOperationChecklist);
router.get('/pre-operation-checklist/record', getPreOperationRecord);
router.get('/pre-operation-checklist/report', generatePreOperationReport);
router.get('/machine-shop/:shopId/latest-params', getLatestMachineParams);
router.get('/pre-operation-checklist/qf-history', getPreOperationQfHistory);

// ============================================================
// ADMIN ROUTES (LIST & EDIT)
// ============================================================
router.get('/pre-operation-checklist/admin/records', getPreOperationRecordsByDateAndLine);
router.put('/pre-operation-checklist/admin/update', updatePreOperationRecord);

module.exports = router;