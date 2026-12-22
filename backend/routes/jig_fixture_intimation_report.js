const express = require('express');
const router = express.Router();

const {
    getJigFixtureMachineDetails,
    saveJigFixtureIssue,
    getJigFixtureRecord,
    generateJigFixtureReport,
    getAdminJigFixtureRecords,
    updateAdminJigFixtureRecord,
    allowRoles,
    getPendingJigFixture,
    getJigFixtureMonitor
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

router.get('/supervisor/pending', allowRoles('jigsupervisor'), getPendingJigFixture);
router.get('/hof/monitor', allowRoles('jighof'), getJigFixtureMonitor);

module.exports = router;