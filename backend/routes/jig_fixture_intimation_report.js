const express = require('express');
const router = express.Router();

const {
    getJigFixtureMachineDetails,
    saveJigFixtureIssue,
    getJigFixtureRecord,
    generateJigFixtureReport
} = require('../controllers/jig_fixture_issue_intimation');

// Get line / machine details
router.get('/machine-details', getJigFixtureMachineDetails);

// Load existing record by date & line
router.get('/record', getJigFixtureRecord);

// Download PDF report
router.get('/report', generateJigFixtureReport);

// Save form
router.post('/', saveJigFixtureIssue);

module.exports = router;