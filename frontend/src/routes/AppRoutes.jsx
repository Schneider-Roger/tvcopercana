import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "../pages/auth/Login";
import Dashboard from "../pages/dashboard/Dashboard";
import TVs from "../pages/tvs/TVs";
import NovaTV from "../pages/tvs/NovaTV";
import Player from "../pages/player/Player";
import Midias from "../pages/midias/Midias";
import PlaylistEditor from "../pages/playlists/PlaylistEditor";
import EditarTV from "../pages/tvs/EditarTV";
import MapaTvs from "../pages/mapa/MapaTvs";
import Templates from "../pages/playlists/Templates";
import TemplateEditor from "../pages/playlists/TemplateEditor";
import ProgramacaoTimeline from "../pages/Programacao/ProgramacaoTimeline";

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("accessToken");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function PublicRoute({ children }) {
  const token = localStorage.getItem("accessToken");

  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tvs"
          element={
            <ProtectedRoute>
              <TVs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tvs/nova"
          element={
            <ProtectedRoute>
              <NovaTV />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tvs/editar/:id"
          element={
            <ProtectedRoute>
              <EditarTV />
            </ProtectedRoute>
          }
        />

        <Route path="/player/:token" element={<Player />} />

        <Route
          path="/midias"
          element={
            <ProtectedRoute>
              <Midias />
            </ProtectedRoute>
          }
        />

        <Route
          path="/playlist-editor"
          element={
            <ProtectedRoute>
              <PlaylistEditor />
            </ProtectedRoute>
          }
        />

        <Route
          path="/mapa"
          element={
            <ProtectedRoute>
              <MapaTvs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/templates"
          element={
            <ProtectedRoute>
              <Templates />
            </ProtectedRoute>
          }
        />

        <Route
          path="/templates/editor"
          element={
            <ProtectedRoute>
              <TemplateEditor />
            </ProtectedRoute>
          }
        />

        <Route
          path="/programacao"
          element={
            <ProtectedRoute>
              <ProgramacaoTimeline />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}