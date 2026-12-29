const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verificarToken } = require('../middlewares/authMiddleware');
const { auditarMutaciones } = require('../middlewares/auditMiddleware');
const { loginRateLimit } = require('../middlewares/loginRateLimit');

// POST /api/v1/auth/login
router.post('/login', loginRateLimit, authController.login);

// GET /api/v1/auth/me
router.get('/me', verificarToken, authController.me);

// POST /api/v1/auth/password
router.post('/password', verificarToken, auditarMutaciones, authController.cambiarPassword);

module.exports = router;
