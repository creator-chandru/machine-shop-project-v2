const express = require('express');
const router = express.Router();
const {
    getSupervisedUsers,
    getUserDailyForms
} = require('../controllers/shiftmanagerController');

router.get('/users', getSupervisedUsers);
router.get('/user-daily-forms', getUserDailyForms);

module.exports = router;