import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminDashboard from './pages/AdminDashboard';
import PlayerPage from './pages/PlayerPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AdminDashboard />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/player" element={<Navigate to="/player/screen-1" replace />} />
      <Route path="/player/:screenId" element={<PlayerPage />} />
    </Routes>
  );
}
