const authService = require("../services/authService");
const asyncHandler = require("../middleware/asyncHandler");

const register = asyncHandler(async (req, res) => {
  const user = await authService.registerUser(req.body);
  res.status(201).json({ user });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json(result);
});

const getParticipationHistory = asyncHandler(async (req, res) => {
  const history = await authService.getParticipationHistory({
    userId: req.userId,
  });

  res.status(200).json({ history });
});

module.exports = {
  register,
  login,
  getParticipationHistory,
};
