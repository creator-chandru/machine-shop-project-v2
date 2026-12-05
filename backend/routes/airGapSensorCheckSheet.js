const express = require('express');
const router = express.Router();

const {
    getPEUsers,
    getLastMachineMeta,
    saveAirGapSensor,
    getPendingPEAirGapData,
    signPEApproval,
    getPendingAirGapData,
    getAirGapSensorCheckSheet,
    generateAirGapReport,
    generateAirGapDayReport,
    getAirGapRecordsByDateAndLine,
    updateAirGapRecord
} = require('../controllers/airGapSensorController.js');

// 1. Get PE Users for Dropdown
router.get('/air-gap-sensor/pe/users', getPEUsers);

// 1.1 Get Last Saved Master Unique ID & Error Proof No for machine
router.get('/air-gap-sensor/last-machine-meta', getLastMachineMeta);

// 2. Save Checksheet
router.post('/air-gap-sensor', saveAirGapSensor);

// 3. Get Pending Reports for Product Engineer Dashboard
router.get('/air-gap-sensor/pe/pending/:name', getPendingPEAirGapData);

// 4. PE Signature Approval endpoint
router.post('/air-gap-sensor/pe/sign', signPEApproval);

// 5. Get Pending Data from Error Proofing (Standard)
router.get('/air-gap-sensor/pending', getPendingAirGapData);

// 6. Get Saved Air Gap Sensor Data (Standard)
router.get('/air-gap-sensor', getAirGapSensorCheckSheet);

// 7. Report PDF
//    - Form page  -> fromDate + toDate  -> range PDF
//    - PE dashboard -> lineCode + date  -> single-day PDF
router.get('/air-gap-sensor/report', (req, res) =>
    (req.query.fromDate && req.query.toDate)
        ? generateAirGapReport(req, res)
        : generateAirGapDayReport(req, res)
);

// 8. Admin routes (list & edit)
router.get('/air-gap-sensor/admin/records', getAirGapRecordsByDateAndLine);
router.put('/air-gap-sensor/admin/update', updateAirGapRecord);

module.exports = router;