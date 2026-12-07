const express = require('express');
const router = express.Router();

const {
    getJigFixtureMachineDetails,
    saveJigFixtureIssue,
    getJigFixtureRecord,
    generateJigFixtureReport,
    getAdminJigFixtureRecords,
    updateAdminJigFixtureRecord
} = require('../controllers/jig_fixture_issue_intimation');

// Get line / machine details
router.get('/machine-details', getJigFixtureMachineDetails);

// Load existing record by date & line
router.get('/record', getJigFixtureRecord);

// Download PDF report
router.get('/report', generateJigFixtureReport);
router.get('/admin/records', getAdminJigFixtureRecords);
router.put('/admin/update', updateAdminJigFixtureRecord);

// Save form
router.post('/', saveJigFixtureIssue);

module.exports = router;