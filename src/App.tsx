import { Navigate, Route, Routes } from 'react-router';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Audit from './pages/Audit';
import EventRoster from './pages/EventRoster';
import Events from './pages/Events';
import Login from './pages/Login';
import Members from './pages/Members';
import Register from './pages/Register';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/daftar" replace />} />
      <Route path="/daftar" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/kegiatan" element={<Events />} />
        <Route path="/kegiatan/:id" element={<EventRoster />} />
        <Route path="/anggota" element={<ProtectedRoute role="admin"><Members /></ProtectedRoute>} />
        <Route path="/audit" element={<ProtectedRoute role="admin" ownerOnly><Audit /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/daftar" replace />} />
    </Routes>
  );
}
