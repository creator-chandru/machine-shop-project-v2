const express = require('express');
const router = express.Router();

const {
    getFourMChangeMonitoringDetails,
    getFourMChangeMonitoringLineDetails,
    getHODUsers,
    getFourMRecord,
    saveFourMChangeMonitoring,
    getPendingHODReports,
    signHODApproval,
    generate4MReport,
    getFourMRecordsByDateAndLine,
    updateFourMRecord
} = require('../controllers/fourMChangeMonitoringCheckSheetController.js');

router.get('/four-m-change-monitoring/:shopId/details', getFourMChangeMonitoringDetails);
router.get('/four-m-change-monitoring/:shopId/line-details', getFourMChangeMonitoringLineDetails);

// HOD User Dropdown
router.get('/four-m-change-monitoring/hods', getHODUsers);

// Fetch existing record by lineCode, machineNo, and date
router.get('/four-m-change-monitoring/record', getFourMRecord);

// Save logic
router.post('/four-m-change-monitoring', saveFourMChangeMonitoring);

// HOD Pending Dashboard Route
router.get('/four-m-change-monitoring/hod/pending/:name', getPendingHODReports);

// HOD Sign Approval
router.post('/four-m-change-monitoring/hod/sign', signHODApproval);

// HOD Report Download
router.get('/four-m-change-monitoring/report', generate4MReport);

// Admin routes (list & edit)
router.get('/four-m-change-monitoring/admin/records', getFourMRecordsByDateAndLine);
router.put('/four-m-change-monitoring/admin/update', updateFourMRecord);

module.exports = router;