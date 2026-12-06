const express = require('express');
const router = express.Router();
const {
    requireGeneralManager,
    getSupervisedUsers,
    getUserDailyForms,
    getShopPartMappings
} = require('../controllers/generalManagerController');

// Read-only: GET routes only. No POST / PUT / DELETE exist for this role.
router.use(requireGeneralManager);

router.get('/users', getSupervisedUsers);
router.get('/user-daily-forms', getUserDailyForms);
router.get('/part-mappings', getShopPartMappings);

module.exports = router;