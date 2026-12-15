import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Studios from './pages/Studios';
import StudioDetail from './pages/StudioDetail';
import MyBookings from './pages/MyBookings';
import Notifications from './pages/Notifications';
import Dashboard from './pages/Dashboard';
import ManageBookings from './pages/ManageBookings';
import ManageStudios from './pages/ManageStudios';
import ManageUsers from './pages/ManageUsers';

const STAFF = ['staff', 'admin'];

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Studios />} />
        <Route path="/studios/:id" element={<StudioDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        {/* Protected route guards: wrong role is redirected. (The API enforces the same rules on the server.) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/notifications" element={<Notifications />} />
        </Route>
        <Route element={<ProtectedRoute roles={STAFF} />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/manage/bookings" element={<ManageBookings />} />
          <Route path="/manage/studios" element={<ManageStudios />} />
        </Route>
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/manage/users" element={<ManageUsers />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
