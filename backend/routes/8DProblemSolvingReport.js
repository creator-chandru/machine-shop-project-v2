const express = require('express');
const router = express.Router();

const {
  saveEightDReport, getEightDReports, getEightDReportById, generateEightDPdf, signEightDApproval,
  getPartSets, getQcEightDReports, getPeEightDReports, getHofEightDReports,
  signQcEightDApproval, signPeEightDApproval, signHofEightDApproval,
  getAdminEightDRecords, updateAdminEightDRecord
} = require('../controllers/8DProblemSolvingReportController.js');

// 1. Static literal endpoints first
router.get('/8d-report/part-sets', getPartSets);
router.get('/8d-report/pdf', generateEightDPdf);
router.get('/8d-report/admin/records', getAdminEightDRecords);
router.put('/8d-report/admin/update', updateAdminEightDRecord);

// 2. Pending lists
router.get('/8d-report/qc/:name', getQcEightDReports);
router.get('/8d-report/pe/:name', getPeEightDReports);
router.get('/8d-report/hof/:name', getHofEightDReports);

// 3. Approval signatures
router.post('/8d-report/sign-qc', signQcEightDApproval);
router.post('/8d-report/sign-pe', signPeEightDApproval);
router.post('/8d-report/sign-hof', signHofEightDApproval);

// 4. General
router.get('/8d-report', getEightDReports);
router.post('/8d-report', saveEightDReport);
router.post('/8d-report/sign', signEightDApproval);

// 5. Parameterized LAST
router.get('/8d-report/:id', getEightDReportById);

module.exports = router;