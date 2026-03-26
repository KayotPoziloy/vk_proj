import { createBrowserRouter } from "react-router";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { OrganizerDashboard } from "./pages/OrganizerDashboard";
import { CreateQuizPage } from "./pages/CreateQuizPage";
import { LobbyPage } from "./pages/LobbyPage";
import { PlayerJoinPage } from "./pages/PlayerJoinPage";
import { PlayerLobbyPage } from "./pages/PlayerLobbyPage";
import { QuizQuestionPage } from "./pages/QuizQuestionPage";
import { LiveQuizPage } from "./pages/LiveQuizPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { RoleRoute } from "./components/RoleRoute";
import { PlayerDashboardPage } from "./pages/PlayerDashboardPage";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: LoginPage,
  },
  {
    path: "/login",
    Component: LoginPage,
  },
  {
    path: "/register",
    Component: RegisterPage,
  },
  {
    path: "/organizer/dashboard",
    Component: () => (
      <ProtectedRoute>
        <OrganizerDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard",
    Component: () => (
      <ProtectedRoute>
        <OrganizerDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/organizer/create-quiz",
    Component: () => (
      <ProtectedRoute>
        <CreateQuizPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/organizer/lobby/:roomCode",
    Component: () => (
      <ProtectedRoute>
        <LobbyPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/organizer/live-quiz/:roomCode",
    Component: () => (
      <ProtectedRoute>
        <LiveQuizPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/player/join",
    Component: PlayerJoinPage,
  },
  {
    path: "/player/dashboard",
    Component: () => (
      <RoleRoute allowedRoles={["player"]} fallbackTo="/dashboard">
        <PlayerDashboardPage />
      </RoleRoute>
    ),
  },
  {
    path: "/join",
    Component: PlayerJoinPage,
  },
  {
    path: "/player/quiz/:roomCode",
    Component: QuizQuestionPage,
  },
  {
    path: "/player/lobby/:roomCode",
    Component: PlayerLobbyPage,
  },
  {
    path: "/leaderboard/:roomCode",
    Component: LeaderboardPage,
  },
]);
