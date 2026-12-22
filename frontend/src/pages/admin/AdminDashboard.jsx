import assets from '../../config/assets';
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  LayoutDashboard, Calendar, Users, Image as ImageIcon, Trophy, 
  BookOpen, MessageSquare, Settings, LogOut, Plus, Trash2, Edit3, 
  CheckCircle2, Download, Search, ExternalLink, RefreshCw, BarChart3, TrendingUp,
  UserCheck, FileText, X, Phone, Mail, GraduationCap, Upload, Camera, Sparkles,
  Loader2, ImagePlus, User
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { splitRegDeadline, combineRegDeadline, getEventState } from '../../utils/eventStatus';
import { notifyDataChanged, useRealtimeSync, useNowTick } from '../../hooks/useRealtimeSync';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);

  // Entities state
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [applications, setApplications] = useState([]);
  const [team, setTeam] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [resources, setResources] = useState([]);
  const [messages, setMessages] = useState([]);
  const [stats, setStats] = useState([]);
  const [settings, setSettings] = useState({});
  const [upiPayments, setUpiPayments] = useState([]);
  const [upiAdmin, setUpiAdmin] = useState({
    upi_id: '',
    upi_qr_url: '',
    upi_payee_name: 'E-Cell DAV Jalandhar',
    payments_enabled: '1'
  });

  // Modals & Filters
  const [modalType, setModalType] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [regSearch, setRegSearch] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [appDeptFilter, setAppDeptFilter] = useState('All');
  const [appStatusFilter, setAppStatusFilter] = useState('All');
  const [selectedApp, setSelectedApp] = useState(null);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [uploadingEventQr, setUploadingEventQr] = useState(false);
  const [uploadingGalleryImage, setUploadingGalleryImage] = useState(false);
  const [uploadingAchieveImage, setUploadingAchieveImage] = useState(false);
  const [uploadingTeamPhoto, setUploadingTeamPhoto] = useState(false);
  const [teamSearch, setTeamSearch] = useState('');
  const [teamCategoryFilter, setTeamCategoryFilter] = useState('All');
  const [brokenTeamImages, setBrokenTeamImages] = useState({});
  const nowMs = useNowTick(15000);

  // Event form
  const [eventForm, setEventForm] = useState({
    id: null,
    title: '',
    slug: '',
    category: 'Workshop',
    poster_url: '',
    event_date: '',
    event_time: '10:00 AM - 04:00 PM',
    venue: 'DAV College Jalandhar',
    short_description: '',
    about_details: '',
    eligibility: 'Open to all students',
    rules: '',
    max_seats: 100,
    status: 'upcoming',
    registration_mode: 'internal',
    external_reg_url: '',
    participation_type: 'individual',
    team_min_size: 1,
    team_max_size: 1,
    is_paid: 0,
    fee_amount: 0,
    payment_qr_url: '',
    reg_deadline: '',
    reg_deadline_date: '',
    reg_deadline_time: '',
    is_featured: 1
  });

  // Team form
  const [teamForm, setTeamForm] = useState({
    id: null,
    name: '',
    designation: '',
    department: '',
    category: 'Core Team',
    is_leadership: 0,
    bio: '',
    photo_url: '',
    linkedin_url: '',
    instagram_url: '',
    email: '',
    display_order: 1
  });

  // Gallery form
  const [galleryForm, setGalleryForm] = useState({
    title: '',
    category: 'Events',
    image_url: '',
    event_name: '',
    caption: '',
    is_featured: 1
  });

  // Achievement form
  const emptyKeyPoints = () => [
    { value: '', label: '' },
    { value: '', label: '' },
    { value: '', label: '' },
  ];

  const normalizeAchieveKeyPoints = (raw) => {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        list = [];
      }
    }
    return [0, 1, 2].map((i) => ({
      value: String(list[i]?.value ?? ''),
      label: String(list[i]?.label ?? ''),
    }));
  };

  const [achieveForm, setAchieveForm] = useState({
    id: null,
    title: '',
    description: '',
    achievement_date: '',
    category: 'Competition',
    image_url: '',
    proof_link: '',
    key_points: emptyKeyPoints(),
    is_featured: 0,
    display_order: 1
  });

  // Resource form
  const [resourceForm, setResourceForm] = useState({
    id: null,
    title: '',
    category: 'Startup',
    resource_type: 'PDF',
    file_url: '',
    link_url: '',
    description: '',
    tags: ''
  });

  const loadAllData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [
      sumData,
      eventsData,
      regsData,
      appsData,
      teamData,
      galData,
      achData,
      resData,
      msgData,
      stData,
      settData,
      paymentData
    ] = await Promise.all([
      api.getDashboardSummary(),
      api.getEvents(),
      api.getRegistrations(),
      api.getMemberApplications(),
      api.getTeam(),
      api.getGallery(),
      api.getAchievements(),
      api.getResources(),
      api.getMessages(),
      api.getStats(),
      api.getSettings(),
      api.getUpiPayments()
    ]);

    setSummary(sumData);
    setEvents(eventsData);
    setRegistrations(regsData);
    setApplications(appsData);
    setTeam(teamData);
    setGallery(galData);
    setAchievements(achData);
    setResources(resData);
    setMessages(msgData);
    setStats(stData);
    setSettings(settData?.settings || {});
    setUpiAdmin(prev => ({
      ...prev,
      ...(settData?.settings || {})
    }));
    setUpiPayments(paymentData.success && Array.isArray(paymentData.data) ? paymentData.data : []);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    loadAllData(false);
  }, [loadAllData]);

  useRealtimeSync(() => loadAllData(true), { intervalMs: 10000 });

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  // Event Poster Upload Handler
  const handlePosterFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WEBP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size exceeds 5MB limit');
      return;
    }

    setUploadingPoster(true);
    try {
      const res = await api.uploadImage(file);
      if (res.success && res.url) {
        setEventForm(prev => ({ ...prev, poster_url: res.url }));
        showToast('Event poster image uploaded!');
      } else {
        showToast(res.message || 'Failed to upload image');
      }
    } catch {
      showToast('Error uploading image');
    } finally {
      setUploadingPoster(false);
    }
  };

  // Event Actions
  const handleSaveEvent = async (e) => {
    e.preventDefault();
    const { reg_deadline_date, reg_deadline_time, ...rest } = eventForm;
    const payload = {
      ...rest,
      reg_deadline: combineRegDeadline(reg_deadline_date, reg_deadline_time),
    };
    const res = await api.saveEvent(payload);
    if (res.success) {
      showToast('Event saved successfully');
      setModalType(null);
      notifyDataChanged('events');
      loadAllData(true);
    } else {
      showToast(res.message || 'Failed to save event');
    }
  };

  const hasCleanupError = (res) => {
    const cleanup = res?.data?.cloudinary_cleanup;
    if (!cleanup) return false;
    if (typeof cleanup.ok === 'boolean') return !cleanup.ok;
    return Object.values(cleanup).some((entry) => entry && typeof entry.ok === 'boolean' && !entry.ok);
  };

  const handleDeleteEvent = async (id) => {
    if (window.confirm('Delete this event?')) {
      const res = await api.deleteEvent(id);
      if (res.success) {
        showToast(hasCleanupError(res) ? 'Event deleted (Cloudinary cleanup failed)' : 'Event deleted');
        notifyDataChanged('events');
        loadAllData(true);
      } else {
        showToast(res.message || 'Failed to delete event');
      }
    }
  };

  // Registration Actions
  const handleUpdateRegStatus = async (id, status) => {
    await api.updateRegistrationStatus(id, status);
    showToast(`Status updated to ${status}`);
    notifyDataChanged('registrations');
    loadAllData(true);
  };

  const handleDeleteReg = async (id) => {
    if (window.confirm('Delete this registration record?')) {
      await api.deleteRegistration(id);
      showToast('Record deleted');
      notifyDataChanged('registrations');
      loadAllData(true);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Reg ID', 'Event Title', 'Name', 'Email', 'Phone', 'College', 'Course', 'Year', 'Status', 'Registered At'];
    const rows = registrations.map(r => [
      r.reg_code,
      `"${r.event_title || ''}"`,
      `"${r.full_name}"`,
      r.email,
      `"${r.phone}"`,
      `"${r.college}"`,
      `"${r.course}"`,
      `"${r.semester_year}"`,
      r.status,
      r.registered_at
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ecell_registrations_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Participant list exported to CSV');
  };

  // Member Application Actions
  const handleUpdateAppStatus = async (id, status, notes = null) => {
    await api.updateMemberApplicationStatus(id, status, notes);
    showToast(`Application status updated to ${status.replace('_', ' ')}`);
    loadAllData();
  };

  const handleDeleteApp = async (id) => {
    if (window.confirm('Delete this membership application record?')) {
      await api.deleteMemberApplication(id);
      showToast('Application deleted');
      loadAllData();
    }
  };

  const handleExportAppCSV = () => {
    const headers = ['Application ID', 'Candidate Name', 'Email', 'Phone', 'College', 'Course', 'Year', 'Student ID', 'Wing Interest', 'Why Join', 'Status', 'Applied At'];
    const rows = applications.map(a => [
      a.app_code,
      `"${a.full_name}"`,
      a.email,
      `"${a.phone}"`,
      `"${a.college || 'DAV College Jalandhar'}"`,
      `"${a.course}"`,
      `"${a.semester_year}"`,
      `"${a.student_id || ''}"`,
      `"${a.department_interest}"`,
      `"${(a.why_join || '').replace(/"/g, '""')}"`,
      a.status,
      a.applied_at
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ecell_member_applications_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Member applications exported to CSV');
  };

  // Team Actions
  const handleSaveTeam = async (e) => {
    e.preventDefault();
    const res = await api.saveTeamMember(teamForm);
    if (res.success) {
      showToast(teamForm.id ? 'Team member updated successfully' : 'Team member added successfully');
      setModalType(null);
      notifyDataChanged('team');
      loadAllData(true);
    } else {
      showToast(res.message || 'Failed to save member');
    }
  };

  const handleDeleteTeam = async (id, name = 'this member') => {
    if (window.confirm(`Are you sure you want to delete ${name} from the team roster?`)) {
      const res = await api.deleteTeamMember(id);
      if (res.success) {
        showToast(hasCleanupError(res) ? 'Team member deleted (Cloudinary cleanup failed)' : 'Team member deleted successfully');
        notifyDataChanged('team');
        loadAllData(true);
      } else {
        showToast(res.message || 'Failed to delete member');
      }
    }
  };

  // Gallery Actions & Image Upload
  const handleGalleryFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WEBP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size exceeds 5MB limit');
      return;
    }

    setUploadingGalleryImage(true);
    try {
      const res = await api.uploadImage(file);
      if (res.success && res.url) {
        setGalleryForm(prev => ({ ...prev, image_url: res.url }));
        showToast('Gallery image uploaded!');
      } else {
        showToast(res.message || 'Failed to upload gallery image');
      }
    } catch {
      showToast('Error uploading image');
    } finally {
      setUploadingGalleryImage(false);
    }
  };

  const handleSaveGallery = async (e) => {
    e.preventDefault();
    if (!galleryForm.image_url) {
      showToast('Please upload an image first');
      return;
    }
    const res = await api.saveGalleryItem(galleryForm);
    if (res.success) {
      showToast(res.message || 'Photo added to gallery');
      setModalType(null);
      setGalleryForm({ title: '', category: 'Events', image_url: '', event_name: '', caption: '', is_featured: 1 });
      notifyDataChanged('gallery');
      loadAllData(true);
    } else {
      showToast(res.message || 'Failed to save photo');
    }
  };

  const handleDeleteGallery = async (id) => {
    if (window.confirm('Delete photo?')) {
      const res = await api.deleteGalleryItem(id);
      if (res.success) {
        showToast(hasCleanupError(res) ? 'Photo removed (Cloudinary cleanup failed)' : (res.message || 'Photo removed'));
        notifyDataChanged('gallery');
        loadAllData(true);
      } else {
        showToast(res.message || 'Failed to delete photo');
      }
    }
  };

  // Team Photo Upload
  const handleTeamFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WEBP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size exceeds 5MB limit');
      return;
    }

    setUploadingTeamPhoto(true);
    try {
      const res = await api.uploadImage(file);
      if (res.success && res.url) {
        setTeamForm(prev => ({ ...prev, photo_url: res.url }));
        showToast('Team member photo uploaded successfully!');
      } else {
        showToast(res.message || 'Failed to upload photo');
      }
    } catch {
      showToast('Error uploading photo');
    } finally {
      setUploadingTeamPhoto(false);
    }
  };

  // Achievement Actions & Image Upload
  const handleAchieveFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WEBP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size exceeds 5MB limit');
      return;
    }

    setUploadingAchieveImage(true);
    try {
      const res = await api.uploadImage(file);
      if (res.success && res.url) {
        setAchieveForm(prev => ({ ...prev, image_url: res.url }));
        showToast('Achievement banner image uploaded!');
      } else {
        showToast(res.message || 'Failed to upload image');
      }
    } catch {
      showToast('Error uploading image');
    } finally {
      setUploadingAchieveImage(false);
    }
  };

  const handleSaveAchievement = async (e) => {
    e.preventDefault();
    const cleanedKeyPoints = (achieveForm.key_points || [])
      .map((kp) => ({ value: String(kp?.value || '').trim(), label: String(kp?.label || '').trim() }))
      .filter((kp) => kp.value || kp.label);
    const res = await api.saveAchievement({ ...achieveForm, key_points: cleanedKeyPoints });
    if (res.success) {
      showToast(achieveForm.id ? 'Achievement updated successfully' : 'Achievement added successfully');
      setModalType(null);
      notifyDataChanged('achievements');
      loadAllData(true);
    } else {
      showToast(res.message || 'Failed to save achievement');
    }
  };

  const handleDeleteAchievement = async (id) => {
    if (window.confirm('Delete this achievement record?')) {
      const res = await api.deleteAchievement(id);
      if (res.success) {
        showToast(hasCleanupError(res) ? 'Achievement deleted (Cloudinary cleanup failed)' : 'Achievement record deleted');
        notifyDataChanged('achievements');
        loadAllData(true);
      } else {
        showToast(res.message || 'Failed to delete achievement');
      }
    }
  };

  // Resource Actions
  const handleSaveResource = async (e) => {
    e.preventDefault();
    const res = await api.saveResource(resourceForm);
    if (res.success) {
      showToast(res.message || 'Resource published');
      setModalType(null);
      notifyDataChanged('resources');
      loadAllData(true);
    } else {
      showToast(res.message || 'Failed to save resource');
    }
  };

  const handleDeleteResource = async (id) => {
    if (window.confirm('Delete this resource?')) {
      const res = await api.deleteResource(id);
      if (res.success) {
        showToast(hasCleanupError(res) ? 'Resource removed (Cloudinary cleanup failed)' : 'Resource removed');
        notifyDataChanged('resources');
        loadAllData(true);
      } else {
        showToast(res.message || 'Failed to delete resource');
      }
    }
  };

  // Message Actions
  const handleToggleMessageRead = async (id, currentStatus) => {
    await api.updateMessageStatus(id, { is_read: currentStatus ? 0 : 1 });
    showToast('Message status updated');
    loadAllData();
  };

  const handleDeleteMessage = async (id) => {
    if (window.confirm('Delete this inquiry message?')) {
      await api.deleteMessage(id);
      showToast('Message deleted');
      loadAllData();
    }
  };

  // Settings Actions
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const mergedSettings = { ...settings, ...upiAdmin };
    const [settingsRes, statsRes] = await Promise.all([
      api.updateSettings({ settings: mergedSettings }),
      api.updateStats(stats)
    ]);
    if (settingsRes.success) {
      showToast(settingsRes.message || 'Settings saved');
      notifyDataChanged('settings');
    } else {
      showToast(settingsRes.message || 'Failed to save settings');
    }
    if (statsRes.success) {
      showToast(statsRes.message || 'Stats updated');
      notifyDataChanged('stats');
    } else if (!settingsRes.success) {
      showToast(statsRes.message || 'Failed to update stats');
    }
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'applications', label: 'Join Requests', icon: UserCheck, badge: applications.filter(a => a.status === 'pending').length },
    { id: 'events', label: 'Events', icon: Calendar, badge: events.length },
    { id: 'registrations', label: 'Registrations', icon: Users, badge: registrations.length },
    { id: 'achievements', label: 'Achievements', icon: Trophy, badge: achievements.length },
    { id: 'team', label: 'Team', icon: Users, badge: team.length },
    { id: 'gallery', label: 'Gallery', icon: ImageIcon, badge: gallery.length },
    { id: 'resources', label: 'Resources', icon: BookOpen, badge: resources.length },
    { id: 'messages', label: 'Messages', icon: MessageSquare, badge: messages.filter(m => !m.is_read).length },
    { id: 'payments', label: 'UPI Payments', icon: CheckCircle2, badge: upiPayments.filter(p => p.status === 'pending').length },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="admin-dashboard min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-slate-900 text-white font-bold text-xs shadow-2xl flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="admin-sidebar w-full md:w-64 bg-white border-r border-slate-200 p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <img
                src={assets.logo}
                alt="E-Cell Logo"
                className="w-9 h-9 object-contain"
              />
              <div>
                <h2 className="font-display font-black text-xs uppercase text-slate-900 leading-tight">E-CELL ADMIN</h2>
                <p className="text-[10px] text-blue-600 font-extrabold uppercase mt-0.5">DAV College Jalandhar</p>
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-600 font-extrabold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="truncate font-semibold">{user?.full_name || 'Admin'}</span>
            <Link to="/" target="_blank" className="text-primary-600 hover:underline flex items-center gap-1 text-[11px] font-bold">
              <span>View Site</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main flex-1 p-6 md:p-10 overflow-y-auto max-h-screen">
        
        {/* Top Header matching Stitch "GOOD MORNING, ADMIN" */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
          <div>
            <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 uppercase">
              {(() => {
                const hour = new Date(nowMs).getHours();
                if (hour >= 5 && hour < 12) return 'GOOD MORNING, ADMIN';
                if (hour >= 12 && hour < 17) return 'GOOD AFTERNOON, ADMIN';
                if (hour >= 17 && hour < 21) return 'GOOD EVENING, ADMIN';
                return 'GOOD NIGHT, ADMIN';
              })()}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Welcome back to E-Cell DAV College platform control center.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadAllData}
              className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 shadow-sm"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ==================================================== */}
        {/* TAB: OVERVIEW */}
        {/* ==================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            
            {/* Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
              <div className="ui-card p-6 bg-white border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Join Applications</span>
                <div className="text-3xl font-display font-black text-blue-600">
                  {applications.length}
                </div>
              </div>

              <div className="ui-card p-6 bg-white border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Upcoming Events</span>
                <div className="text-3xl font-display font-black text-slate-900">
                  {events.filter(e => e.status === 'upcoming').length}
                </div>
              </div>

              <div className="ui-card p-6 bg-white border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Event Registrations</span>
                <div className="text-3xl font-display font-black text-emerald-600">
                  {registrations.length}
                </div>
              </div>

              <div className="ui-card p-6 bg-white border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Inquiries</span>
                <div className="text-3xl font-display font-black text-slate-900">
                  {messages.length}
                </div>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Quick Actions</span>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setActiveTab('applications')}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider shadow-sm flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Review Join Requests</span>
                </button>

                <button
                  onClick={() => {
                    setEventForm({
                      title: '',
                      slug: '',
                      category: 'Workshop',
                      poster_url: '',
                      event_date: new Date().toISOString().slice(0, 10),
                      event_time: '10:00 AM - 04:00 PM',
                      venue: 'DAV College Jalandhar',
                      short_description: '',
                      about_details: '',
                      eligibility: 'Open to all students',
                      rules: '',
                      max_seats: 100,
                      status: 'upcoming',
                      registration_mode: 'internal',
                      external_reg_url: '',
                      participation_type: 'individual',
                      team_min_size: 1,
                      team_max_size: 1,
                      is_paid: 0,
                      fee_amount: 0,
                      payment_qr_url: '',
                      reg_deadline: '',
                      reg_deadline_date: '',
                      reg_deadline_time: '',
                      is_featured: 1
                    });
                    setModalType('event');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider shadow-sm flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Event</span>
                </button>

                <button
                  onClick={() => {
                    setTeamForm({
                      name: '',
                      designation: '',
                      department: '',
                      category: 'Core Team',
                      is_leadership: 0,
                      bio: '',
                      photo_url: '',
                      linkedin_url: '',
                      instagram_url: '',
                      email: '',
                      display_order: team.length + 1
                    });
                    setModalType('team');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Add Team Member</span>
                </button>
              </div>
            </div>

            {/* Overview Tables Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Recent Member Applications (7 cols) */}
              <div className="lg:col-span-7 ui-card p-6 bg-white border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900 uppercase">Recent Join Applications</h3>
                    <p className="text-[11px] text-slate-400">Latest student recruitment submissions</p>
                  </div>
                  <button onClick={() => setActiveTab('applications')} className="text-xs font-bold text-blue-600 hover:underline">
                    View All →
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold text-[10px]">
                        <th className="pb-2">Applicant</th>
                        <th className="pb-2">Wing</th>
                        <th className="pb-2">Course</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {applications.slice(0, 4).map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setSelectedApp(app)}>
                          <td className="py-3 font-semibold text-slate-900">{app.full_name}</td>
                          <td className="py-3 text-blue-600 font-bold">{app.department_interest}</td>
                          <td className="py-3 text-slate-500">{app.course} ({app.semester_year})</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              app.status === 'selected' ? 'bg-emerald-50 text-emerald-700' :
                              app.status === 'shortlisted' ? 'bg-blue-50 text-blue-700' :
                              app.status === 'interview_scheduled' ? 'bg-amber-50 text-amber-700' :
                              app.status === 'rejected' ? 'bg-rose-50 text-rose-700' :
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {app.status.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Registration Activity Chart Box (5 cols) */}
              {(() => {
                const today = new Date();
                const dayBuckets = Array.from({ length: 7 }, (_, i) => {
                  const d = new Date(today);
                  d.setDate(today.getDate() - (6 - i));
                  const key = d.toISOString().slice(0, 10);
                  const label = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
                  return { key, label, count: 0 };
                });
                const bucketMap = Object.fromEntries(dayBuckets.map(b => [b.key, b]));
                const prevStart = new Date(today);
                prevStart.setDate(today.getDate() - 13);
                const currStart = new Date(today);
                currStart.setDate(today.getDate() - 6);
                const prevKey = prevStart.toISOString().slice(0, 10);
                const currKey = currStart.toISOString().slice(0, 10);
                let prevWeek = 0;
                let thisWeek = 0;

                for (const reg of registrations) {
                  const raw = String(reg.registered_at || '').trim();
                  if (!raw) continue;
                  const dateKey = raw.slice(0, 10);
                  if (bucketMap[dateKey]) {
                    bucketMap[dateKey].count += 1;
                  }
                  if (dateKey >= currKey) thisWeek += 1;
                  else if (dateKey >= prevKey) prevWeek += 1;
                }

                const maxCount = Math.max(1, ...dayBuckets.map(b => b.count));
                const trendText = prevWeek > 0
                  ? `${thisWeek >= prevWeek ? '+' : ''}${Math.round(((thisWeek - prevWeek) / prevWeek) * 100)}% this week`
                  : `${thisWeek} this week`;

                return (
                  <div className="lg:col-span-5 ui-card p-6 bg-white border border-slate-200 space-y-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm text-slate-900 uppercase">Registration Activity</h3>
                        <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5" /> {trendText}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">Live delegate signups across campus chapters</p>
                    </div>

                    <div className="h-32 flex items-end justify-between gap-2 pt-4 px-2">
                      {dayBuckets.map((bucket) => {
                        const pct = bucket.count > 0 ? Math.max(10, Math.round((bucket.count / maxCount) * 100)) : 4;
                        return (
                          <div key={bucket.key} className="flex-1 flex flex-col items-center gap-1" title={`${bucket.key}: ${bucket.count} registration(s)`}>
                            <div
                              className="w-full bg-blue-100 hover:bg-blue-600 rounded-t-lg transition-all"
                              style={{ height: `${pct}%` }}
                            />
                            <span className="text-[9px] text-slate-400 font-mono">{bucket.label}</span>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setActiveTab('registrations')}
                      className="w-full py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider text-center"
                    >
                      Manage All Registrations
                    </button>
                  </div>
                );
              })()}

            </div>

          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: JOIN APPLICATIONS / RECRUITMENT */}
        {/* ==================================================== */}
        {activeTab === 'applications' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Search candidate by name, email or App ID..."
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs w-full sm:w-64 shadow-sm"
                />

                <select
                  value={appDeptFilter}
                  onChange={(e) => setAppDeptFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs shadow-sm font-semibold"
                >
                  <option value="All">All Wings / Depts</option>
                  <option value="Events & Logistics">Events & Logistics</option>
                  <option value="Marketing & PR">Marketing & PR</option>
                  <option value="Technical & Web">Technical & Web</option>
                  <option value="Creative & Design">Creative & Design</option>
                  <option value="Content & Editorial">Content & Editorial</option>
                  <option value="Startup Incubation">Startup Incubation</option>
                </select>

                <select
                  value={appStatusFilter}
                  onChange={(e) => setAppStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs shadow-sm font-semibold"
                >
                  <option value="All">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="interview_scheduled">Interview Scheduled</option>
                  <option value="selected">Selected</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <button
                onClick={handleExportAppCSV}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Export Applications CSV</span>
              </button>
            </div>

            <div className="ui-card bg-white border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">App ID</th>
                    <th className="p-4">Candidate</th>
                    <th className="p-4">Course & Year</th>
                    <th className="p-4">Preferred Wing</th>
                    <th className="p-4">Statement of Purpose</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications
                    .filter(a => {
                      if (appDeptFilter !== 'All' && a.department_interest !== appDeptFilter) return false;
                      if (appStatusFilter !== 'All' && a.status !== appStatusFilter) return false;
                      if (!appSearch) return true;
                      const q = appSearch.toLowerCase();
                      return a.full_name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q) || a.app_code.toLowerCase().includes(q);
                    })
                    .map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50">
                        <td className="p-4 font-mono font-bold text-blue-600">{app.app_code}</td>
                        <td className="p-4">
                          <div className="font-bold text-slate-900">{app.full_name}</div>
                          <div className="text-[11px] text-slate-400">{app.email} • {app.phone}</div>
                        </td>
                        <td className="p-4 text-slate-700">
                          <div>{app.course}</div>
                          <div className="text-[11px] text-slate-400">{app.semester_year}</div>
                        </td>
                        <td className="p-4">
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase bg-blue-50 text-blue-700 border border-blue-100">
                            {app.department_interest}
                          </span>
                        </td>
                        <td className="p-4 max-w-xs">
                          <p className="text-slate-600 line-clamp-2 leading-snug">{app.why_join}</p>
                          <button
                            onClick={() => setSelectedApp(app)}
                            className="text-[11px] font-bold text-blue-600 hover:underline mt-0.5"
                          >
                            Read Full Profile →
                          </button>
                        </td>
                        <td className="p-4">
                          <select
                            value={app.status}
                            onChange={(e) => handleUpdateAppStatus(app.id, e.target.value)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                              app.status === 'selected' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                              app.status === 'shortlisted' ? 'bg-blue-50 text-blue-800 border-blue-300' :
                              app.status === 'interview_scheduled' ? 'bg-amber-50 text-amber-800 border-amber-300' :
                              app.status === 'rejected' ? 'bg-rose-50 text-rose-800 border-rose-300' :
                              'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            <option value="pending">Pending</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="interview_scheduled">Interview Scheduled</option>
                            <option value="selected">Selected</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </td>
                        <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => setSelectedApp(app)}
                            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600"
                            title="View Full Profile"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteApp(app.id)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                            title="Delete Application"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: EVENTS */}
        {/* ==================================================== */}
        {activeTab === 'events' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">Manage Campus Events</h3>
                <span className="text-xs text-slate-500">Total: {events.length} active events on portal</span>
              </div>
              <button
                onClick={() => {
                  setEventForm({
                    title: '',
                    slug: '',
                    category: 'Workshop',
                    poster_url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg',
                    event_date: new Date().toISOString().slice(0, 10),
                    event_time: '10:00 AM - 04:00 PM',
                    venue: 'DAV College Jalandhar',
                    short_description: '',
                    about_details: '',
                    eligibility: 'Open to all students',
                    rules: '',
                    max_seats: 100,
                    status: 'upcoming',
                    registration_mode: 'internal',
                    external_reg_url: '',
                    participation_type: 'individual',
                    team_min_size: 1,
                    team_max_size: 1,
                    is_paid: 0,
                    fee_amount: 0,
                    payment_qr_url: '',
                    reg_deadline: '',
                    reg_deadline_date: '',
                    reg_deadline_time: '',
                    is_featured: 1
                  });
                  setModalType('event');
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Event</span>
              </button>
            </div>

            <div className="ui-card bg-white border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Poster</th>
                    <th className="p-4">Event Details</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Date & Time</th>
                    <th className="p-4">Seats / Mode</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50">
                      <td className="p-4 w-20">
                        <div className="w-16 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-xs flex-shrink-0">
                          <img
                            src={ev.poster_url || 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg'}
                            alt={ev.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.src = 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg';
                            }}
                          />
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-900 max-w-xs">{ev.title}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-xs">{ev.venue}</div>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-100">
                          {ev.category}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-slate-600">
                        <div>{ev.event_date}</div>
                        <div className="text-[10px] text-slate-400">{ev.event_time || 'Full Day'}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-semibold text-slate-800">{ev.registrations_count || 0} / {ev.max_seats || '∞'}</div>
                        <div className="text-[10px] text-slate-400 capitalize">{ev.registration_mode || 'Internal'}</div>
                      </td>
                      <td className="p-4">
                        {(() => {
                          const evState = getEventState(ev, nowMs);
                          const pillClass = evState.badge.variant === 'completed'
                            ? 'bg-slate-900 text-white'
                            : evState.badge.variant === 'closed'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : evState.badge.variant === 'live'
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
                          return (
                            <div className="space-y-1">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase inline-block ${pillClass}`}>
                                {evState.badge.label}
                              </span>
                              {ev.reg_deadline && (
                                <div className="text-[10px] font-mono text-slate-400">
                                  Closes: {String(ev.reg_deadline).replace('T', ' ').slice(0, 16)}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setEventForm({ ...ev, ...splitRegDeadline(ev.reg_deadline) });
                            setModalType('event');
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="Edit Event & Image"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteEvent(ev.id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                          title="Delete Event"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: REGISTRATIONS */}
        {/* ==================================================== */}
        {activeTab === 'registrations' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <input
                type="text"
                placeholder="Search by participant name, email or Pass ID..."
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs w-full sm:w-80 shadow-sm"
              />

              <button
                onClick={handleExportCSV}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV Roster</span>
              </button>
            </div>

            <div className="ui-card bg-white border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Pass ID</th>
                    <th className="p-4">Name</th>
                    <th className="p-4">Contact</th>
                    <th className="p-4">Event</th>
                    <th className="p-4">Attendance</th>
                    <th className="p-4 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations
                    .filter(r => {
                      if (!regSearch) return true;
                      const q = regSearch.toLowerCase();
                      return r.full_name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.reg_code.toLowerCase().includes(q);
                    })
                    .map((reg) => (
                      <tr key={reg.id} className="hover:bg-slate-50">
                        <td className="p-4 font-mono font-bold text-primary-600">{reg.reg_code}</td>
                        <td className="p-4 font-bold text-slate-900">{reg.full_name}</td>
                        <td className="p-4 text-slate-500">{reg.email}</td>
                        <td className="p-4 text-slate-800 truncate max-w-xs">{reg.event_title}</td>
                        <td className="p-4">
                          <select
                            value={reg.status}
                            onChange={(e) => handleUpdateRegStatus(reg.id, e.target.value)}
                            className="px-2 py-1 rounded bg-slate-50 border border-slate-200 text-xs"
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="attended">Attended (Present)</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleDeleteReg(reg.id)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: ACHIEVEMENTS */}
        {/* ==================================================== */}
        {activeTab === 'achievements' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">Milestones & Achievements</h3>
                <span className="text-xs text-slate-500">Total: {achievements.length} awards, podiums & incubation laurels</span>
              </div>
              <button
                onClick={() => {
                  setAchieveForm({
                    id: null,
                    title: '',
                    description: '',
                    achievement_date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                    category: 'Competition',
                    image_url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613515/ecell/seed/photo-1511578314322-379afb476865.jpg',
                    proof_link: '',
                    key_points: emptyKeyPoints(),
                    is_featured: 0,
                    display_order: achievements.length + 1
                  });
                  setModalType('achievement');
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Add Achievement</span>
              </button>
            </div>

            <div className="ui-card bg-white border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Media / Image</th>
                    <th className="p-4">Title & Details</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Date / Timeline</th>
                    <th className="p-4">Proof Link</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {achievements.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="p-4 w-20">
                        <div className="w-16 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-2xs flex items-center justify-center flex-shrink-0">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.src = 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613515/ecell/seed/photo-1511578314322-379afb476865.jpg';
                              }}
                            />
                          ) : (
                            <div className="w-full h-full bg-amber-50 text-amber-600 flex items-center justify-center">
                              <Trophy className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-4 max-w-sm">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div className="font-bold text-slate-900 leading-snug">{item.title}</div>
                          {Boolean(Number(item.is_featured)) && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-blue-600 text-white">
                              Pinned
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{item.description}</div>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs">
                          {item.category || 'Competition'}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-slate-700 whitespace-nowrap">
                        {item.achievement_date}
                      </td>
                      <td className="p-4">
                        {item.proof_link ? (
                          <a
                            href={item.proof_link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
                          >
                            <span>Verify</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">No link</span>
                        )}
                      </td>
                      <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setAchieveForm({
                              id: item.id,
                              title: item.title,
                              description: item.description,
                              achievement_date: item.achievement_date || '',
                              category: item.category || 'Competition',
                              image_url: item.image_url || '',
                              proof_link: item.proof_link || '',
                              key_points: normalizeAchieveKeyPoints(item.key_points),
                              is_featured: item.is_featured !== undefined ? item.is_featured : 0,
                              display_order: item.display_order || 1
                            });
                            setModalType('achievement');
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="Edit Achievement & Image"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteAchievement(item.id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                          title="Delete Achievement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: TEAM */}
        {/* ==================================================== */}
        {activeTab === 'team' && (
          <div className="space-y-6">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Search member by name, role, dept..."
                    value={teamSearch}
                    onChange={(e) => setTeamSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs shadow-2xs"
                  />
                </div>

                <select
                  value={teamCategoryFilter}
                  onChange={(e) => setTeamCategoryFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs shadow-2xs font-semibold"
                >
                  <option value="All">All Categories</option>
                  <option value="Core Team">Core Team</option>
                  <option value="Faculty / Mentors">Faculty / Mentors</option>
                  <option value="Event Team">Event Team</option>
                  <option value="PR Team">PR Team</option>
                  <option value="Marketing & PR">Marketing & PR</option>
                  <option value="Technical Team">Technical Team</option>
                  <option value="Creative Team">Creative Team</option>
                </select>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                <span className="text-xs text-slate-500 font-semibold">
                  Showing {
                    team.filter(m => {
                      const matchSearch = (m.name || '').toLowerCase().includes(teamSearch.toLowerCase()) ||
                                          (m.designation || '').toLowerCase().includes(teamSearch.toLowerCase()) ||
                                          (m.department || '').toLowerCase().includes(teamSearch.toLowerCase());
                      const matchCategory = teamCategoryFilter === 'All' || m.category === teamCategoryFilter;
                      return matchSearch && matchCategory;
                    }).length
                  } of {team.length} members
                </span>

                <button
                  onClick={() => {
                    setTeamForm({
                      id: null,
                      name: '',
                      designation: '',
                      department: '',
                      category: 'Core Team',
                      is_leadership: 0,
                      bio: '',
                      photo_url: '',
                      linkedin_url: '',
                      instagram_url: '',
                      email: '',
                      display_order: team.length + 1
                    });
                    setModalType('team');
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Team Member</span>
                </button>
              </div>
            </div>

            {/* Team Members Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {team
                .filter(m => {
                  const matchSearch = (m.name || '').toLowerCase().includes(teamSearch.toLowerCase()) ||
                                      (m.designation || '').toLowerCase().includes(teamSearch.toLowerCase()) ||
                                      (m.department || '').toLowerCase().includes(teamSearch.toLowerCase());
                  const matchCategory = teamCategoryFilter === 'All' || m.category === teamCategoryFilter;
                  return matchSearch && matchCategory;
                })
                .map((m) => (
                  <div key={m.id} className="ui-card p-5 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between gap-4 shadow-2xs hover:border-blue-300 transition-all group">
                    <div className="flex items-start gap-3.5">
                      <div className="relative shrink-0">
                        {m.photo_url && !brokenTeamImages[m.photo_url] ? (
                          <img
                            src={m.photo_url}
                            alt={m.name}
                            className="w-14 h-14 rounded-2xl object-cover border border-slate-100 shadow-2xs"
                            onError={() => {
                              setBrokenTeamImages(prev => ({ ...prev, [m.photo_url]: true }));
                            }}
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shadow-2xs">
                            <User className="w-7 h-7" />
                          </div>
                        )}
                        {Boolean(m.is_leadership) && (
                          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center text-[10px] font-black shadow-xs" title="Executive Leadership">
                            ★
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-blue-50 text-blue-700 border border-blue-100">
                            {m.category || 'Core Team'}
                          </span>
                          {Boolean(m.is_leadership) && (
                            <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
                              Leadership
                            </span>
                          )}
                        </div>

                        <h4 className="font-display font-bold text-slate-900 text-sm mt-1 truncate">{m.name}</h4>
                        <p className="text-xs text-blue-600 font-bold truncate">{m.designation}</p>
                        {m.department && <p className="text-[11px] text-slate-400 truncate mt-0.5">{m.department}</p>}
                      </div>
                    </div>

                    {m.bio && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed bg-slate-50 p-2 rounded-xl">
                        {m.bio}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                      {/* Social Links */}
                      <div className="flex items-center gap-2">
                        {m.email && (
                          <a href={`mailto:${m.email}`} className="text-slate-400 hover:text-blue-600" title={m.email}>
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {m.linkedin_url && (
                          <a href={m.linkedin_url} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-blue-600" title="LinkedIn Profile">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setTeamForm({
                              id: m.id,
                              name: m.name || '',
                              designation: m.designation || '',
                              department: m.department || '',
                              category: m.category || 'Core Team',
                              is_leadership: m.is_leadership ? 1 : 0,
                              bio: m.bio || '',
                              photo_url: m.photo_url || '',
                              linkedin_url: m.linkedin_url || '',
                              instagram_url: m.instagram_url || '',
                              email: m.email || '',
                              display_order: m.display_order || 1
                            });
                            setModalType('team');
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 transition-colors"
                          title="Edit Details & Photo"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteTeam(m.id, m.name)}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
                          title="Delete Member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {team.length === 0 && (
              <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 space-y-2">
                <Users className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-semibold">No team members added yet.</p>
              </div>
            )}
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: GALLERY */}
        {/* ==================================================== */}
        {activeTab === 'gallery' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">Campus & Event Gallery</h3>
                <span className="text-xs text-slate-500">Total: {gallery.length} photos</span>
              </div>
              <button
                onClick={() => {
                  setGalleryForm({
                    title: '',
                    category: 'Events',
                    image_url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg',
                    event_name: 'E-Cell DAV Event',
                    caption: '',
                    is_featured: 1
                  });
                  setModalType('gallery');
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Upload New Photo</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {gallery.map((g) => (
                <div key={g.id} className="ui-card rounded-2xl overflow-hidden bg-white border border-slate-200 group flex flex-col justify-between shadow-2xs">
                  <div className="relative h-40 overflow-hidden bg-slate-100">
                    <img
                      src={g.image_url}
                      alt={g.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.target.src = 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg';
                      }}
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase bg-slate-900/80 text-white backdrop-blur-xs">
                      {g.category || 'Events'}
                    </span>
                  </div>

                  <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs leading-snug line-clamp-1">{g.title}</h4>
                      {g.caption && <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{g.caption}</p>}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-[10px] text-slate-400 truncate">{g.event_name || 'Campus'}</span>
                      <button
                        onClick={() => handleDeleteGallery(g.id)}
                        className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                        title="Delete Photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: RESOURCES */}
        {/* ==================================================== */}
        {activeTab === 'resources' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-base text-slate-900">Resources & Toolkits</h3>
              <button onClick={() => {
                setResourceForm({ id: null, title: '', category: 'Startup', resource_type: 'PDF', file_url: '', link_url: '', description: '', tags: '' });
                setModalType('resource');
              }} className="px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold hover:bg-primary-700 flex items-center gap-2">
                <Plus className="w-4 h-4" /> Add Resource
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {resources.map((r) => (
                <div key={r.id} className="ui-card p-4 bg-white border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wide bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {r.resource_type}
                    </span>
                    <span className="text-[11px] text-slate-400 font-bold uppercase">{r.category}</span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900">{r.title}</h4>
                  <p className="text-xs text-slate-500 line-clamp-2">{r.description}</p>
                  {r.tags && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.tags.split(',').map((tag, idx) => (
                        <span key={idx} className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">#{tag.trim()}</span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button onClick={() => {
                      setResourceForm(r);
                      setModalType('resource');
                    }} className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDeleteResource(r.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
              {resources.length === 0 && (
                <div className="text-center py-16 ui-card max-w-md mx-auto p-8 bg-slate-50">
                  <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                  <h3 className="font-bold text-sm text-slate-900 mt-3">No Resources Yet</h3>
                  <p className="text-xs text-slate-500 mt-1">Click "Add Resource" to publish your first toolkit.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: MESSAGES / INQUIRIES */}
        {/* ==================================================== */}
        {activeTab === 'messages' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">Contact & Mentorship Inquiries</h3>
                <span className="text-xs text-slate-500">Total: {messages.length} messages received from website</span>
              </div>
            </div>

            <div className="ui-card bg-white border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-400 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Sender</th>
                    <th className="p-4">Subject & Message</th>
                    <th className="p-4">Received</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {messages.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        No contact inquiries yet.
                      </td>
                    </tr>
                  ) : (
                    messages.map((msg) => (
                      <tr key={msg.id} className={`hover:bg-slate-50 ${!msg.is_read ? 'bg-blue-50/40 font-semibold' : ''}`}>
                        <td className="p-4">
                          <div className="font-bold text-slate-900">{msg.name}</div>
                          <div className="text-[11px] text-slate-500">{msg.email} • {msg.phone}</div>
                        </td>
                        <td className="p-4 max-w-sm">
                          <div className="font-bold text-slate-800">{msg.subject || 'General Inquiry'}</div>
                          <div className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{msg.message}</div>
                        </td>
                        <td className="p-4 font-mono text-slate-500 whitespace-nowrap">
                          {msg.created_at ? new Date(msg.created_at).toLocaleDateString() : 'Recent'}
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => handleToggleMessageRead(msg.id, msg.is_read)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              msg.is_read
                                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                            }`}
                          >
                            {msg.is_read ? 'Read' : 'Mark Unread'}
                          </button>
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: DIRECT UPI PAYMENTS */}
        {/* ==================================================== */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            <div className="ui-card p-6 bg-white border border-slate-200 space-y-4">
              <div>
                <h3 className="font-bold text-sm text-slate-900 uppercase">UPI Payment Configuration</h3>
                <p className="text-xs text-slate-500 mt-1">Configure participant payment details. Submissions are never auto-approved.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">UPI ID</label>
                  <input value={upiAdmin.upi_id || ''} onChange={(e) => setUpiAdmin({...upiAdmin, upi_id: e.target.value})} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" placeholder="name@upi" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Payee Name</label>
                  <input value={upiAdmin.upi_payee_name || ''} onChange={(e) => setUpiAdmin({...upiAdmin, upi_payee_name: e.target.value})} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">UPI QR Code</label>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
                      showToast('Please select a valid image file (JPG, PNG, WEBP)');
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      showToast('Image size exceeds 5MB limit');
                      return;
                    }
                    const result = await api.uploadImage(file);
                    if (result.success) setUpiAdmin({...upiAdmin, upi_qr_url: result.url});
                    else showToast(result.message || 'QR upload failed');
                  }} className="text-xs" />
                  {upiAdmin.upi_qr_url && <img src={upiAdmin.upi_qr_url} alt="UPI QR" className="mt-2 w-32 h-32 object-contain border rounded-xl p-2" />}
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Payments</label>
                  <select value={String(upiAdmin.payments_enabled ?? '1')} onChange={(e) => setUpiAdmin({...upiAdmin, payments_enabled: e.target.value})} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                    <option value="1">Enabled</option>
                    <option value="0">Disabled</option>
                  </select>
                </div>
              </div>
              <button onClick={async () => {
                const res = await api.updateSettings({ settings: upiAdmin });
                showToast(res.success ? 'UPI settings saved' : (res.message || 'Failed to save'));
                if (res.success) notifyDataChanged('settings');
              }} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Save UPI Settings</button>
            </div>

            <div className="ui-card bg-white border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900">Payment Submissions</h3>
                <button onClick={() => {
                  const headers = ['Event','Name','Email','Phone','UTR','Amount','Status','Screenshot','Submitted'];
                  const rows = upiPayments.map(p => [p.event_title,p.full_name,p.email,p.phone,p.utr,p.amount,p.status,p.screenshot_url,p.submitted_at]);
                  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g,'""')}"`).join(',')).join('\n');
                  const url = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
                  const a = document.createElement('a'); a.href=url; a.download='upi-payment-records.csv'; a.click(); URL.revokeObjectURL(url);
                }} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">Export CSV</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[900px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase"><tr><th className="p-3">Event / Participant</th><th className="p-3">UTR</th><th className="p-3">Amount</th><th className="p-3">Proof</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {upiPayments.map(p => (
                      <tr key={p.id}>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{p.event_title}</div>
                          <div>{p.full_name}</div>
                          <div className="text-slate-500">{p.email}</div>
                          {p.team_name && <div className="mt-1 font-bold text-violet-700">Team: {p.team_name} ({p.team_size})</div>}
                          {p.team_members_json && (
                            <details className="mt-1 text-slate-600">
                              <summary className="cursor-pointer text-blue-600 font-bold">Team members</summary>
                              {(() => {
                                try {
                                  const members = typeof p.team_members_json === 'string' ? JSON.parse(p.team_members_json) : p.team_members_json;
                                  return <div className="mt-1 space-y-1">{(Array.isArray(members) ? members : []).map((m, i) => <div key={i}>{i + 2}. {m.name} — {m.email} — {m.phone} — {m.course}</div>)}</div>;
                                } catch { return <span>Invalid team data</span>; }
                              })()}
                            </details>
                          )}
                        </td>
                        <td className="p-3 font-mono">{p.utr}</td>
                        <td className="p-3">₹{Number(p.amount).toFixed(2)}</td>
                        <td className="p-3">{p.screenshot_url ? <a href={p.screenshot_url} target="_blank" rel="noreferrer" className="text-blue-600 font-bold">View Screenshot</a> : '-'}</td>
                        <td className="p-3"><span className={`px-2 py-1 rounded-full font-bold ${p.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : p.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{p.status}</span></td>
                        <td className="p-3 space-x-2">
                          <button onClick={async () => {
                            const r = await api.updateUpiPaymentStatus({id:p.id,status:'approved'});
                            if (r.success) {
                              showToast(r.data?.email_sent ? `Approved — email sent to ${p.email}` : `Approved — email delivery could not be confirmed for ${p.email}`);
                              notifyDataChanged('upi_payments');
                              notifyDataChanged('registrations');
                              notifyDataChanged('events');
                              loadAllData(true);
                            } else {
                              showToast(r.message || 'Failed to approve payment');
                            }
                          }} className="px-2 py-1 rounded bg-emerald-600 text-white">Approve</button>
                          <button onClick={async () => {
                            const r = await api.updateUpiPaymentStatus({id:p.id,status:'rejected'});
                            if (r.success) {
                              showToast(r.data?.email_sent ? `Rejected — email sent to ${p.email}` : `Rejected — email delivery could not be confirmed for ${p.email}`);
                              notifyDataChanged('upi_payments');
                              loadAllData(true);
                            } else {
                              showToast(r.message || 'Failed to reject payment');
                            }
                          }} className="px-2 py-1 rounded bg-rose-600 text-white">Reject</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {upiPayments.length === 0 && <div className="p-8 text-center text-sm text-slate-500">No payment submissions yet.</div>}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB: SETTINGS & STATS */}
        {/* ==================================================== */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="space-y-6 max-w-3xl">
            <div className="ui-card p-6 bg-white border border-slate-200 space-y-4">
              <h3 className="font-bold text-sm text-slate-900 uppercase">Live Homepage Counters</h3>
              <div className="grid grid-cols-2 gap-4">
                {stats.map((st, idx) => (
                  <div key={st.id} className="p-3 bg-slate-50 rounded-xl space-y-1">
                    <label className="text-xs text-slate-400 font-bold block">{st.label}</label>
                    <input
                      type="text"
                      value={st.value_number}
                      onChange={(e) => {
                        const updated = [...stats];
                        updated[idx].value_number = e.target.value;
                        setStats(updated);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-sm font-bold"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs uppercase tracking-wider"
            >
              Save Settings
            </button>
          </form>
        )}

      </main>

      {/* Modal Dialogs */}
      {modalType === 'event' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  {eventForm.id ? 'Edit Event' : 'Create New Event'}
                </h3>
                <p className="text-xs text-slate-400">Configure event details, dates, and banner poster</p>
              </div>
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4 text-xs">
              
              {/* ==================================================== */}
              {/* EVENT POSTER / IMAGE UPLOAD SECTION */}
              {/* ==================================================== */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-700 font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-blue-600" />
                    <span>Event Poster Image</span>
                  </label>
                  {eventForm.poster_url && (
                    <button
                      type="button"
                      onClick={() => setEventForm({ ...eventForm, poster_url: '' })}
                      className="text-[11px] font-bold text-rose-600 hover:underline"
                    >
                      Clear Image
                    </button>
                  )}
                </div>

                {/* Poster Live Preview */}
                {eventForm.poster_url ? (
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shadow-inner group">
                    <img
                      src={eventForm.poster_url}
                      alt="Poster Preview"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.target.src = 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/90 text-slate-900 backdrop-blur-xs">
                        Poster Preview
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-blue-600 text-white shadow-xs">
                        {eventForm.category || 'Workshop'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="h-32 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center p-4 bg-white/50 text-slate-400 gap-1.5">
                    <ImagePlus className="w-8 h-8 text-slate-300" />
                    <span className="text-xs font-semibold">No poster image selected</span>
                    <span className="text-[10px] text-slate-400">Upload an image file or paste an image URL below</span>
                  </div>
                )}

                {/* Upload Button */}
                <div className="pt-1">
                  <label className="text-[11px] font-bold text-slate-600 mb-1 block">Upload from Device:</label>
                  <label className={`w-full py-2.5 px-3 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-700 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs ${uploadingPoster ? 'opacity-60 cursor-not-allowed' : ''}`}>
                    {uploadingPoster ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        <span>Uploading Poster...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-blue-600" />
                        <span>Choose Image File (JPG/PNG)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={uploadingPoster}
                      onChange={handlePosterFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Quick Preset Imagery */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Quick Preset Cover Templates:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '💡 Tech Workshop', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613540/ecell/seed/photo-1540575467063-178a50c2df87.jpg' },
                      { label: '🚀 Hackathon / Ideathon', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613511/ecell/seed/photo-1504384308090-c894fdcc538d.jpg' },
                      { label: '🎤 Keynote Summit', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613502/ecell/seed/photo-1475721027785-f74eccf877e2.jpg' },
                      { label: '🏆 Pitch Deck', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613544/ecell/seed/photo-1559136555-9303baea8ebd.jpg' },
                      { label: '🤖 AI Bootcamp', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_800/v1797613526/ecell/seed/photo-1526374965328-7f61d4dc18c5.jpg' }
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setEventForm({ ...eventForm, poster_url: preset.url })}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 border border-slate-200 text-[10px] font-semibold text-slate-600 transition-colors shadow-2xs"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* ==================================================== */}
              {/* PARTICIPATION TYPE */}
              {/* ==================================================== */}
              <div className="p-4 rounded-2xl bg-violet-50/60 border border-violet-200 space-y-3">
                <div>
                  <div className="text-slate-800 font-bold">Participation Type</div>
                  <p className="text-[11px] text-slate-500">Choose whether participants register individually or as a team.</p>
                </div>
                <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1">
                  <label className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${eventForm.participation_type !== 'team' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                    <input
                      type="radio"
                      name="event-participation-type"
                      checked={eventForm.participation_type !== 'team'}
                      onChange={() => setEventForm({ ...eventForm, participation_type: 'individual', team_min_size: 1, team_max_size: 1 })}
                      className="sr-only"
                    />
                    Individual
                  </label>
                  <label className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${eventForm.participation_type === 'team' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                    <input
                      type="radio"
                      name="event-participation-type"
                      checked={eventForm.participation_type === 'team'}
                      onChange={() => setEventForm({ ...eventForm, participation_type: 'team', team_min_size: eventForm.team_min_size || 2, team_max_size: eventForm.team_max_size || 4 })}
                      className="sr-only"
                    />
                    Team
                  </label>
                </div>
                {eventForm.participation_type === 'team' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-600 font-bold mb-1 block">Minimum Team Size *</label>
                      <input type="number" min="2" value={eventForm.team_min_size || 2} onChange={(e) => setEventForm({ ...eventForm, team_min_size: Math.max(2, parseInt(e.target.value) || 2) })} className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200" />
                    </div>
                    <div>
                      <label className="text-slate-600 font-bold mb-1 block">Maximum Team Size *</label>
                      <input type="number" min={eventForm.team_min_size || 2} value={eventForm.team_max_size || 4} onChange={(e) => setEventForm({ ...eventForm, team_max_size: Math.max(parseInt(e.target.value) || 2, eventForm.team_min_size || 2) })} className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200" />
                    </div>
                  </div>
                )}
              </div>

              {/* ==================================================== */}
              {/* PAID EVENT SETTINGS */}
              {/* ==================================================== */}
              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-slate-800 font-bold">Event Registration Type</div>
                    <p className="text-[11px] text-slate-500">Choose whether registrations are free or paid.</p>
                  </div>
                  <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1">
                    <label className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${!Boolean(eventForm.is_paid) ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                      <input
                        type="radio"
                        name="event-registration-type"
                        checked={!Boolean(eventForm.is_paid)}
                        onChange={() => setEventForm({ ...eventForm, is_paid: 0, fee_amount: 0 })}
                        className="sr-only"
                      />
                      Free
                    </label>
                    <label className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${Boolean(eventForm.is_paid) ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                      <input
                        type="radio"
                        name="event-registration-type"
                        checked={Boolean(eventForm.is_paid)}
                        onChange={() => setEventForm({ ...eventForm, is_paid: 1 })}
                        className="sr-only"
                      />
                      Paid
                    </label>
                  </div>
                </div>

                {Boolean(eventForm.is_paid) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-600 font-bold mb-1 block">Fee Amount (INR) *</label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={eventForm.fee_amount || ''}
                        onChange={(e) => setEventForm({ ...eventForm, fee_amount: e.target.value })}
                        placeholder="499"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-slate-600 font-bold mb-1 block">Event Payment QR Code (optional)</label>
                      <label className={`w-full min-h-10 px-3 py-2 rounded-xl border border-dashed border-blue-300 bg-white hover:bg-blue-50 text-blue-700 font-bold flex items-center justify-center gap-2 cursor-pointer ${uploadingEventQr ? 'opacity-60 cursor-not-allowed' : ''}`}>
                        <Upload className="w-4 h-4" />
                        <span>{uploadingEventQr ? 'Uploading QR...' : eventForm.payment_qr_url ? 'Replace QR Code' : 'Upload QR Code Image'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploadingEventQr}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
                              showToast('Please select a valid image file (JPG, PNG, WEBP)');
                              return;
                            }
                            if (file.size > 5 * 1024 * 1024) {
                              showToast('Image size exceeds 5MB limit');
                              return;
                            }
                            setUploadingEventQr(true);
                            const result = await api.uploadImage(file);
                            setUploadingEventQr(false);
                            if (result.success) {
                              setEventForm(prev => ({ ...prev, payment_qr_url: result.url }));
                              showToast('Event QR code uploaded');
                            } else {
                              showToast(result.message || 'QR code upload failed');
                            }
                          }}
                        />
                      </label>
                      {eventForm.payment_qr_url && (
                        <div className="flex items-center gap-3 rounded-xl bg-white border border-slate-200 p-2">
                          <img src={eventForm.payment_qr_url} alt="Event payment QR" className="w-20 h-20 object-contain rounded-lg border border-slate-100" />
                          <button
                            type="button"
                            onClick={() => setEventForm(prev => ({ ...prev, payment_qr_url: '' }))}
                            className="text-xs font-bold text-rose-600 hover:underline"
                          >
                            Remove QR
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* ==================================================== */}
              {/* CORE EVENT FIELDS */}
              {/* ==================================================== */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-slate-600 font-bold mb-1 block">Event Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tech Ideathon 2026"
                    value={eventForm.title}
                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Category *</label>
                  <select
                    value={eventForm.category}
                    onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800"
                  >
                    <option value="Workshop">Workshop</option>
                    <option value="Competition">Competition</option>
                    <option value="Seminar">Seminar</option>
                    <option value="Talk">Talk</option>
                    <option value="Summit">Summit</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Event Date *</label>
                  <input
                    type="date"
                    required
                    value={eventForm.event_date}
                    onChange={(e) => setEventForm({ ...eventForm, event_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Time / Schedule</label>
                  <input
                    type="text"
                    placeholder="10:00 AM - 04:00 PM"
                    value={eventForm.event_time || ''}
                    onChange={(e) => setEventForm({ ...eventForm, event_time: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Event Status</label>
                  <select
                    value={eventForm.status}
                    onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="live">Live Now</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="past">Past / Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Registration Closing Date</label>
                  <input
                    type="date"
                    value={eventForm.reg_deadline_date || ''}
                    onChange={(e) => setEventForm({ ...eventForm, reg_deadline_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Registration Closing Time</label>
                  <input
                    type="time"
                    value={eventForm.reg_deadline_time || ''}
                    onChange={(e) => setEventForm({ ...eventForm, reg_deadline_time: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 -mt-2">
                Once this deadline passes (IST), the event automatically switches to Registration Closed. After the event date/time ends, it is tagged Completed.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Venue / Campus Location</label>
                  <input
                    type="text"
                    placeholder="Auditorium, DAV College Jalandhar"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Max Capacity (Seats)</label>
                  <input
                    type="number"
                    placeholder="100"
                    value={eventForm.max_seats || 100}
                    onChange={(e) => setEventForm({ ...eventForm, max_seats: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-bold mb-1 block">Short Description *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Concise overview for cards and portal listings..."
                  value={eventForm.short_description}
                  onChange={(e) => setEventForm({ ...eventForm, short_description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingPoster || uploadingEventQr}
                  className="px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm flex items-center gap-1.5"
                >
                  <span>{eventForm.id ? 'Update Event' : 'Publish Event'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Achievement Create / Edit Modal */}
      {modalType === 'achievement' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  {achieveForm.id ? 'Edit Milestone / Achievement' : 'Add Milestone / Achievement'}
                </h3>
                <p className="text-xs text-slate-400">Add competition awards, incubation laurels, or press milestones</p>
              </div>
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAchievement} className="space-y-4 text-xs">
              
              {/* Image Upload Zone */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-700 font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    <span>Achievement Image / Award Banner</span>
                  </label>
                  {achieveForm.image_url && (
                    <button
                      type="button"
                      onClick={() => setAchieveForm({ ...achieveForm, image_url: '' })}
                      className="text-[11px] font-bold text-rose-600 hover:underline"
                    >
                      Clear Image
                    </button>
                  )}
                </div>

                {/* Live Image Preview */}
                {achieveForm.image_url ? (
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shadow-inner group">
                    <img
                      src={achieveForm.image_url}
                      alt="Achievement Preview"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.target.src = 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613515/ecell/seed/photo-1511578314322-379afb476865.jpg';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/90 text-slate-900 backdrop-blur-xs">
                        Banner Preview
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-amber-500 text-slate-900 shadow-xs">
                        {achieveForm.category || 'Competition'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="h-28 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center p-4 bg-white/50 text-slate-400 gap-1.5">
                    <ImagePlus className="w-7 h-7 text-slate-300" />
                    <span className="text-xs font-semibold">No achievement image uploaded</span>
                    <span className="text-[10px] text-slate-400">Upload a certificate/trophy image or pick a preset</span>
                  </div>
                )}

                {/* Upload Action */}
                <div className="pt-1">
                  <label className="text-[11px] font-bold text-slate-600 mb-1 block">Upload from Device:</label>
                  <label className={`w-full py-2.5 px-3 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs ${uploadingAchieveImage ? 'opacity-60 cursor-not-allowed' : ''}`}>
                    {uploadingAchieveImage ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                        <span>Uploading Image...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-amber-600" />
                        <span>Choose Image (JPG/PNG)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={uploadingAchieveImage}
                      onChange={handleAchieveFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Quick Presets */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Quick Preset Cover Templates:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '🏆 National Challenge Trophy', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613515/ecell/seed/photo-1511578314322-379afb476865.jpg' },
                      { label: '💡 Smart Ideathon Podium', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613531/ecell/seed/photo-1531482615713-2afd69097998.jpg' },
                      { label: '🚀 Startup Incubation', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613542/ecell/seed/photo-1556761175-5973dc0f32e7.jpg' },
                      { label: '🏅 Best Cell Citation', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613549/ecell/seed/photo-1567427017947-545c5f8d16ad.jpg' },
                      { label: '💰 Innovation Grant Cheque', url: 'https://res.cloudinary.com/oxkdvezt/image/upload/f_auto,q_auto,w_1000/v1797613544/ecell/seed/photo-1559136555-9303baea8ebd.jpg' }
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setAchieveForm({ ...achieveForm, image_url: preset.url })}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 border border-slate-200 text-[10px] font-semibold text-slate-600 transition-colors shadow-2xs"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-slate-600 font-bold mb-1 block">Achievement / Honor Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1st Place - National Smart India Ideathon 2025"
                    value={achieveForm.title}
                    onChange={(e) => setAchieveForm({ ...achieveForm, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Category *</label>
                  <select
                    value={achieveForm.category}
                    onChange={(e) => setAchieveForm({ ...achieveForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800"
                  >
                    <option value="Competition">Competition</option>
                    <option value="Student Innovation">Student Innovation</option>
                    <option value="Incubation Milestone">Incubation Milestone</option>
                    <option value="Institutional Award">Institutional Award</option>
                    <option value="Leadership Citation">Leadership Citation</option>
                    <option value="Grant & Funding">Grant & Funding</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Date / Timeline *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. December 2025"
                    value={achieveForm.achievement_date}
                    onChange={(e) => setAchieveForm({ ...achieveForm, achievement_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Proof / Certificate / Press URL</label>
                  <input
                    type="url"
                    placeholder="https://davjalandhar.ac.in/..."
                    value={achieveForm.proof_link}
                    onChange={(e) => setAchieveForm({ ...achieveForm, proof_link: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-bold mb-1 block">Description / Details *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the milestone, organizing body, student team participants, and impact..."
                  value={achieveForm.description}
                  onChange={(e) => setAchieveForm({ ...achieveForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              {/* Optional Key Points / Highlight Metrics */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div>
                  <span className="font-bold text-slate-800 block text-xs">Key Points / Highlights (Optional)</span>
                  <span className="text-[10px] text-slate-500">Add up to 3 short stat highlights shown on the pinned spotlight card (e.g. Value: "AIR 118", Label: "Rank in India").</span>
                </div>
                <div className="space-y-2">
                  {(achieveForm.key_points || emptyKeyPoints()).map((kp, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder={`Point ${idx + 1} Value (e.g. ${['AIR 118', 'Top 10%', '500+'][idx] || 'Highlight'})`}
                        value={kp.value}
                        onChange={(e) => {
                          const updated = [...(achieveForm.key_points || emptyKeyPoints())];
                          updated[idx] = { ...updated[idx], value: e.target.value };
                          setAchieveForm({ ...achieveForm, key_points: updated });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 font-semibold text-slate-900"
                      />
                      <input
                        type="text"
                        placeholder={`Point ${idx + 1} Label (e.g. ${['Rank in India', '1,200+ Teams', 'Minds Mentored'][idx] || 'Details'})`}
                        value={kp.label}
                        onChange={(e) => {
                          const updated = [...(achieveForm.key_points || emptyKeyPoints())];
                          updated[idx] = { ...updated[idx], label: e.target.value };
                          setAchieveForm({ ...achieveForm, key_points: updated });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Pin Achievement Checkbox */}
              <div className="p-3 bg-blue-50/70 border border-blue-200/70 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block text-xs">Pin Achievement</span>
                  <span className="text-[10px] text-slate-500">Feature this achievement in the top pinned spotlight on the Achievements page</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(Number(achieveForm.is_featured))}
                    onChange={(e) => setAchieveForm({ ...achieveForm, is_featured: e.target.checked ? 1 : 0 })}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingAchieveImage}
                  className="px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm flex items-center gap-1.5"
                >
                  <span>{achieveForm.id ? 'Update Achievement' : 'Save Achievement'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalType === 'team' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">
                  {teamForm.id ? 'Edit Team Member Details & Photo' : 'Add New Team Member'}
                </h3>
                <p className="text-xs text-slate-400">Update executive info, designation, department, social links and headshot photo</p>
              </div>
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTeam} className="space-y-4 text-xs">
              
              {/* Photo Upload & Preview Section */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-slate-700 font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-blue-600" />
                    <span>Member Photo / Avatar</span>
                  </label>
                  {teamForm.photo_url && (
                    <button
                      type="button"
                      onClick={() => setTeamForm({ ...teamForm, photo_url: '' })}
                      className="text-[11px] font-bold text-rose-600 hover:underline"
                    >
                      Clear Photo
                    </button>
                  )}
                </div>

                {/* Live Avatar Preview */}
                <div className="flex items-center gap-4 p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="relative shrink-0">
                    {teamForm.photo_url && !brokenTeamImages[teamForm.photo_url] ? (
                      <img
                        src={teamForm.photo_url}
                        alt="Avatar Preview"
                        className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-500/20 shadow-xs"
                        onError={() => {
                          setBrokenTeamImages(prev => ({ ...prev, [teamForm.photo_url]: true }));
                        }}
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-slate-100 border-2 border-slate-200 flex items-center justify-center text-slate-400 shadow-xs">
                        <User className="w-8 h-8" />
                      </div>
                    )}
                    {Boolean(teamForm.is_leadership) && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center text-[9px] font-black shadow-xs">
                        ★
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm truncate">{teamForm.name || 'Team Member Name'}</h4>
                    <p className="text-xs text-blue-600 font-semibold truncate">{teamForm.designation || 'Designation / Role'}</p>
                    <p className="text-[11px] text-slate-400 truncate">{teamForm.department || 'Department'} • {teamForm.category}</p>
                  </div>
                </div>

                {/* Upload Button */}
                <div className="pt-1">
                  <label className="text-[11px] font-bold text-slate-600 mb-1 block">Upload from Device:</label>
                  <label className={`w-full py-2.5 px-3 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-700 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs ${uploadingTeamPhoto ? 'opacity-60 cursor-not-allowed' : ''}`}>
                    {uploadingTeamPhoto ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        <span>Uploading Photo...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-blue-600" />
                        <span>Choose Headshot (JPG/PNG)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={uploadingTeamPhoto}
                      onChange={handleTeamFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Core Information Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-slate-600 font-bold mb-1 block">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Aryaman Batra"
                    value={teamForm.name}
                    onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Category *</label>
                  <select
                    value={teamForm.category}
                    onChange={(e) => setTeamForm({ ...teamForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800"
                  >
                    <option value="Core Team">Core Team</option>
                    <option value="Faculty / Mentors">Faculty / Mentors</option>
                    <option value="Event Team">Event Team</option>
                    <option value="PR Team">PR Team</option>
                    <option value="Marketing & PR">Marketing & PR</option>
                    <option value="Technical Team">Technical Team</option>
                    <option value="Creative Team">Creative Team</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Designation / Role *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. President / Head of Technology"
                    value={teamForm.designation}
                    onChange={(e) => setTeamForm({ ...teamForm, designation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Department / Course</label>
                  <input
                    type="text"
                    placeholder="e.g. B.Com Professional (3rd Year)"
                    value={teamForm.department}
                    onChange={(e) => setTeamForm({ ...teamForm, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Contact Email</label>
                  <input
                    type="email"
                    placeholder="member@davjalandhar.ac.in"
                    value={teamForm.email}
                    onChange={(e) => setTeamForm({ ...teamForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Display Order</label>
                  <input
                    type="number"
                    placeholder="1"
                    value={teamForm.display_order || 1}
                    onChange={(e) => setTeamForm({ ...teamForm, display_order: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-600 font-bold mb-1 block">LinkedIn Profile URL</label>
                  <input
                    type="url"
                    placeholder="https://linkedin.com/in/username"
                    value={teamForm.linkedin_url}
                    onChange={(e) => setTeamForm({ ...teamForm, linkedin_url: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>

                <div>
                  <label className="text-slate-600 font-bold mb-1 block">Instagram Profile URL</label>
                  <input
                    type="url"
                    placeholder="https://instagram.com/username"
                    value={teamForm.instagram_url}
                    onChange={(e) => setTeamForm({ ...teamForm, instagram_url: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              {/* Leadership Toggle Checkbox */}
              <div className="p-3 bg-amber-50/70 border border-amber-200/70 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block text-xs">Executive Leadership Board</span>
                  <span className="text-[10px] text-slate-500">Feature this member with a leadership badge on the public Team page</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(teamForm.is_leadership)}
                    onChange={(e) => setTeamForm({ ...teamForm, is_leadership: e.target.checked ? 1 : 0 })}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                  />
                </label>
              </div>

              <div>
                <label className="text-slate-600 font-bold mb-1 block">Short Bio / Quote</label>
                <textarea
                  rows={2}
                  placeholder="Brief 1-2 sentence introduction or background..."
                  value={teamForm.bio}
                  onChange={(e) => setTeamForm({ ...teamForm, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingTeamPhoto}
                  className="px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm flex items-center gap-1.5"
                >
                  <span>{teamForm.id ? 'Update Team Member' : 'Add Team Member'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gallery Photo Upload Modal */}
      {modalType === 'gallery' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-4 shadow-2xl border border-slate-200">
            <h3 className="font-display font-bold text-lg text-slate-900">Upload Gallery Photo</h3>
            <form onSubmit={handleSaveGallery} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-500 font-bold mb-1 block">Photo Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ideathon 2026 Prototyping Arena"
                  value={galleryForm.title}
                  onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-500 font-bold mb-1 block">Category</label>
                  <select
                    value={galleryForm.category}
                    onChange={(e) => setGalleryForm({ ...galleryForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <option value="Events">Events</option>
                    <option value="Competitions">Competitions</option>
                    <option value="Workshops">Workshops</option>
                    <option value="Team">Team</option>
                    <option value="Campus">Campus</option>
                    <option value="Behind The Scenes">Behind The Scenes</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-500 font-bold mb-1 block">Event Name</label>
                  <input
                    type="text"
                    placeholder="e.g. E-Summit DAV"
                    value={galleryForm.event_name}
                    onChange={(e) => setGalleryForm({ ...galleryForm, event_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 font-bold mb-1 block">Image Source *</label>
                <div className="space-y-2">
                  {galleryForm.image_url && (
                    <div className="relative h-32 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                      <img src={galleryForm.image_url} alt="Gallery Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <label className={`w-full py-2 px-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer text-xs ${uploadingGalleryImage ? 'opacity-60 cursor-not-allowed' : ''}`}>
                    {uploadingGalleryImage ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading Image...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Image from Device</span>
                      </>
                    )}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploadingGalleryImage} onChange={handleGalleryFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-slate-500 font-bold mb-1 block">Caption</label>
                <textarea
                  rows={2}
                  placeholder="Short description of the photo..."
                  value={galleryForm.caption}
                  onChange={(e) => setGalleryForm({ ...galleryForm, caption: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingGalleryImage}
                  className="px-6 py-2 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-60"
                >
                  Save Photo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resource Modal */}
      {modalType === 'resource' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-4 shadow-2xl border border-slate-200">
            <h3 className="font-display font-bold text-lg text-slate-900">{resourceForm.id ? 'Edit Resource' : 'Add New Resource'}</h3>
            <form onSubmit={handleSaveResource} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-500 font-bold mb-1 block">Title *</label>
                <input type="text" required value={resourceForm.title} onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-500 font-bold mb-1 block">Category</label>
                  <select value={resourceForm.category} onChange={(e) => setResourceForm({ ...resourceForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                    {['Startup','Entrepreneurship','Finance','Marketing','Useful Tools','Leadership'].map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 font-bold mb-1 block">Type</label>
                  <select value={resourceForm.resource_type} onChange={(e) => setResourceForm({ ...resourceForm, resource_type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                    <option value="PDF">PDF</option>
                    <option value="Template">Template</option>
                    <option value="Guide">Guide</option>
                    <option value="Video">Video</option>
                    <option value="Link">Link</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-slate-500 font-bold mb-1 block">File URL or Download Link</label>
                <input type="url" value={resourceForm.file_url} onChange={(e) => setResourceForm({ ...resourceForm, file_url: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" placeholder="https://..." />
              </div>
              <div>
                <label className="text-slate-500 font-bold mb-1 block">Description *</label>
                <textarea rows={3} value={resourceForm.description} onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold">Cancel</button>
                <button type="submit" className="px-6 py-2 rounded-xl bg-blue-600 text-white font-bold">{resourceForm.id ? 'Update Resource' : 'Publish Resource'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Candidate Profile Review Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-6 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-100">
                  {selectedApp.app_code}
                </span>
                <h3 className="font-display font-black text-xl text-slate-900 mt-2">
                  {selectedApp.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Applied for <strong className="text-blue-600">{selectedApp.department_interest}</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-xs"
              >
                ✕ Close
              </button>
            </div>

            {/* Candidate Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Email Address</span>
                <span className="font-semibold text-slate-800 break-all">{selectedApp.email}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Phone / WhatsApp</span>
                <span className="font-semibold text-slate-800">{selectedApp.phone}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Course & Year</span>
                <span className="font-semibold text-slate-800">{selectedApp.course} ({selectedApp.semester_year})</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Roll / Student ID</span>
                <span className="font-semibold text-slate-800">{selectedApp.student_id || 'N/A'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Submitted On</span>
                <span className="font-semibold text-slate-800">
                  {selectedApp.applied_at ? new Date(selectedApp.applied_at).toLocaleDateString() : 'Recent'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Current Status</span>
                <span className="font-bold text-blue-700 capitalize">{selectedApp.status.replace('_', ' ')}</span>
              </div>
            </div>

            {/* Statement of Purpose */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Statement of Purpose (Why Join E-Cell?)
              </h4>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-slate-700 text-xs leading-relaxed whitespace-pre-wrap">
                {selectedApp.why_join}
              </div>
            </div>

            {/* Past Experience / Skills */}
            {selectedApp.past_experience && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Relevant Experience / Key Skills
                </h4>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-slate-700 text-xs leading-relaxed whitespace-pre-wrap">
                  {selectedApp.past_experience}
                </div>
              </div>
            )}

            {/* Links / Portfolio */}
            {selectedApp.linkedin_url && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Portfolio / LinkedIn / GitHub
                </h4>
                <a
                  href={selectedApp.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block p-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold underline break-all"
                >
                  {selectedApp.linkedin_url} ↗
                </a>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Update Status:</label>
                <select
                  value={selectedApp.status}
                  onChange={(e) => {
                    const newStatus = e.target.value;
                    handleUpdateAppStatus(selectedApp.id, newStatus);
                    setSelectedApp({ ...selectedApp, status: newStatus });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-xs font-bold"
                >
                  <option value="pending">Pending</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="interview_scheduled">Interview Scheduled</option>
                  <option value="selected">Selected</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <button
                onClick={() => setSelectedApp(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
