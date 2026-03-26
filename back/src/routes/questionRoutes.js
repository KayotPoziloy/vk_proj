const express = require("express");
const { createQuestion } = require("../controllers/questionController");
const { validateBody } = require("../middleware/validate");
const { requireOrganizer } = require("../middleware/authMiddleware");
const { createQuestionSchema } = require("../validators/schemas");

const router = express.Router();

router.post("/", requireOrganizer, validateBody(createQuestionSchema), createQuestion);

module.exports = router;
