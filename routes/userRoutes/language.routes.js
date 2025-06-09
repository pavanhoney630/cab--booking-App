const express = require('express');
const router = express.Router();

const { savedLanguagePrefrence, getAllLanguages, getUserLanguagePreference } = require('../../controllers/UserController/language.controller');
const { userValidateToken } = require('../../middlewares/user.middleware');

router.post('/saveLanguage', userValidateToken, savedLanguagePrefrence);
router.get('/getAllLanguages',userValidateToken, getAllLanguages);
router.get('/getUserLanguagePreference', userValidateToken, getUserLanguagePreference);

module.exports = router;
