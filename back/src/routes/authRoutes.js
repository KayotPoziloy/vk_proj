const express = require("express");
const { register, login, getParticipationHistory } = require("../controllers/authController");
const { validateBody } = require("../middleware/validate");
const { verifyJwt } = require("../middleware/authMiddleware");
const { registerSchema, loginSchema } = require("../validators/schemas");

const router = express.Router();

router.post("/register", validateBody(registerSchema), register);
router.post("/login", validateBody(loginSchema), login);
router.get("/me/participation-history", verifyJwt, getParticipationHistory);

module.exports = router;
