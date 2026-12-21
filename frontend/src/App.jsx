import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';

// Public Pages
import About from './pages/About';
import Events from './pages/Events';
import EventDetails from './pages/EventDetails';
import Register from './pages/Register';
import Join from './pages/Join';
import Team from './pages/Team';
import Gallery from './pages/Gallery';
import Achievements from './pages/Achievements';
import Resources from './pages/Resources';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';
import UiPreview from './pages/UiPreview';
import DavSummit from './pages/DavSummit';
import LiveEvents from './pages/LiveEvents';

// Admin Pages
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';

// Protected Route Wrapper for Admin Panel
function ProtectedAdminRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

export default function App() {
  const { pathname } = useLocation();
  const isUiPreview = pathname === '/' || pathname === '/ui-preview';
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <AuthProvider>
      <div className="min-h-screen flex flex-col bg-background text-text selection:bg-accent selection:text-background">
        <ScrollToTop />
        {!isUiPreview && <Navbar />}

        <main className={`flex-1 ${isUiPreview ? '' : isAdminRoute ? 'ecell-admin' : 'ecell-public'}`}>
          <Routes>
            {/* Public Website Routes */}
            <Route path="/" element={<UiPreview />} />
            <Route path="/about" element={<About />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:slug" element={<EventDetails />} />
            <Route path="/join" element={<Join />} />
            <Route path="/register" element={<Register />} />
            <Route path="/team" element={<Team />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/dav-summit" element={<DavSummit />} />
            <Route path="/live-events" element={<LiveEvents />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/ui-preview" element={<Navigate to="/" replace />} />

            {/* Admin Routes */}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedAdminRoute>
                  <AdminDashboard />
                </ProtectedAdminRoute>
              }
            />
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

            {/* 404 Route */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>

        {!isUiPreview && <Footer />}
      </div>
    </AuthProvider>
  );
}
