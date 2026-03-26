const express = require("express");
const { createSession, joinSession, startSession, getLeaderboard, getCurrentQuestion, nextQuestion, endSession, getSessionById, getSessionByCode, getOrganizerSessionHistory } = require("../controllers/sessionController");
const { verifyJwt, optionalAuth, requireOrganizer } = require("../middleware/authMiddleware");
const { validateBody } = require("../middleware/validate");
const { createSessionSchema, joinSessionSchema, startSessionSchema, nextQuestionSchema, endSessionSchema } = require("../validators/schemas");

const router = express.Router();

router.post("/create", verifyJwt, requireOrganizer, validateBody(createSessionSchema), createSession);
router.post("/join", optionalAuth, validateBody(joinSessionSchema), joinSession);
router.post("/start", verifyJwt, requireOrganizer, validateBody(startSessionSchema), startSession);
router.post("/next-question", verifyJwt, requireOrganizer, validateBody(nextQuestionSchema), nextQuestion);
router.post("/end", verifyJwt, requireOrganizer, validateBody(endSessionSchema), endSession);
router.get("/organizer/history", verifyJwt, requireOrganizer, getOrganizerSessionHistory);
router.get("/code/:roomCode", getSessionByCode);
router.get("/:id/leaderboard", getLeaderboard);
router.get("/:id/current-question", getCurrentQuestion);
router.get("/:id", getSessionById);

module.exports = router;
