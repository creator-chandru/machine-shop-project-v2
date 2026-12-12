const express = require('express');
const router = express.Router();

const {
  saveEightDReport, getEightDReports, getEightDReportById, generateEightDPdf, 
  getPartSets,
  getAdminEightDRecords, updateAdminEightDRecord
} = require('../controllers/8DProblemSolvingReportController.js');

// 1. Static literal endpoints first
router.get('/8d-report/part-sets', getPartSets);
router.get('/8d-report/pdf', generateEightDPdf);
router.get('/8d-report/admin/records', getAdminEightDRecords);
router.put('/8d-report/admin/update', updateAdminEightDRecord);



// 4. General
router.get('/8d-report', getEightDReports);
router.post('/8d-report', saveEightDReport);

// 5. Parameterized LAST
router.get('/8d-report/:id', getEightDReportById);

module.exports = router;