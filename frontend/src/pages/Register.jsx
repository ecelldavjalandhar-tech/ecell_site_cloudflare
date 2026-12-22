import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Rocket, Calendar, CheckCircle2, AlertCircle, ArrowRight, 
  Sparkles, User, Mail, Phone, School, BookOpen, Clock, Lightbulb,
  Upload, Loader2, Trash2
} from 'lucide-react';
import { LinkedInIcon } from '../components/SocialIcons';
import { api } from '../services/api';
import RegistrationReceipt from '../components/RegistrationReceipt';
import assets from '../config/assets';
import { getEventState } from '../utils/eventStatus';
import { notifyDataChanged, useRealtimeSync, useNowTick } from '../hooks/useRealtimeSync';

export default function Register() {
  const [searchParams] = useSearchParams();
  const preselectedEventId = searchParams.get('event');

  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(preselectedEventId || '');
  const [loadingEvents, setLoadingEvents] = useState(true);

  // Form State
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    college: 'DAV College, Jalandhar',
    course: '',
    semester_year: '1st Year',
    student_id: '',
    linkedin_url: '',
    startup_idea: '',
    team_name: '',
    team_size: 2
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [registeredResult, setRegisteredResult] = useState(null);
  const [closedEvents, setClosedEvents] = useState(new Set());
  const [upiSettings, setUpiSettings] = useState({});
  const [utr, setUtr] = useState('');
  const [teamMembers, setTeamMembers] = useState([]);
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState(null);
  const nowMs = useNowTick(15000);
  const chosenEvent = events.find((ev) => String(ev.id) === String(selectedEventId));

  const loadEventsAndSettings = useCallback(async (silent = false) => {
    const [data, settingsData] = await Promise.all([
      api.getEvents(),
      api.getSettings()
    ]);
    const list = Array.isArray(data) ? data : [];
    // Include upcoming, live, and ongoing events (exclude completed/cancelled)
    const activeEvents = list.filter((ev) => !getEventState(ev, Date.now()).isCompleted);
    setEvents(activeEvents);
    setUpiSettings(settingsData?.settings || settingsData || {});
    const closed = new Set(
      activeEvents
        .filter((ev) => !getEventState(ev, Date.now()).canRegister)
        .map((ev) => String(ev.id))
    );
    setClosedEvents(closed);
    if (!silent) {
      if (preselectedEventId && activeEvents.some((ev) => String(ev.id) === String(preselectedEventId))) {
        setSelectedEventId(String(preselectedEventId));
      } else {
        const openEvents = activeEvents.filter((ev) => getEventState(ev, Date.now()).canRegister);
        if (openEvents.length > 0) setSelectedEventId((prev) => prev || String(openEvents[0].id));
      }
      setLoadingEvents(false);
    }
  }, [preselectedEventId]);

  useEffect(() => {
    loadEventsAndSettings(false);
  }, [loadEventsAndSettings]);

  useRealtimeSync(() => loadEventsAndSettings(true), {
    intervalMs: 10000,
    scopes: ['events', 'settings', 'registrations'],
  });

  useEffect(() => {
    async function loadStatus() {
      if (!chosenEvent?.is_paid || !formData.email) {
        setPaymentStatus(null);
        return;
      }
      const result = await api.getUpiPaymentStatus(chosenEvent.id, formData.email);
      setPaymentStatus(result.success && result.data?.length ? result.data[0] : null);
    }
    loadStatus();
  }, [chosenEvent?.id, formData.email]);

  const handleScreenshotUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMessage('Only JPG, PNG, or WEBP screenshots are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('Screenshot exceeds 10MB limit.');
      return;
    }
    setUploadingScreenshot(true);
    setScreenshotName(file.name);
    const result = await api.uploadPaymentScreenshot(file);
    setUploadingScreenshot(false);
    if (result.success && result.data?.url) {
      setScreenshotUrl(result.data.url);
    } else {
      setScreenshotName('');
      setErrorMessage(result.message || 'Screenshot upload failed.');
    }
  };

  const copyUpiId = async () => {
    const upiId = upiSettings.upi_id || '';
    if (!upiId) return;
    await navigator.clipboard.writeText(upiId);
  };

  const openUpiIntent = () => {
    if (!chosenEvent || !upiSettings.upi_id) return;
    const params = new URLSearchParams({
      pa: upiSettings.upi_id,
      pn: upiSettings.upi_payee_name || 'E-Cell DAV Jalandhar',
      am: String(chosenEvent.fee_amount || 0),
      cu: 'INR',
      tn: `Registration fee - ${chosenEvent.title}`
    });
    window.location.href = `upi://pay?${params.toString()}`;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleTeamSizeChange = (e) => {
    const value = parseInt(e.target.value) || 0;
    setFormData((prev) => ({ ...prev, team_size: value }));
    const memberCount = Math.max(0, value - 1);
    setTeamMembers((prev) => Array.from({ length: memberCount }, (_, index) => prev[index] || {
      name: '',
      email: '',
      phone: '',
      course: ''
    }));
  };

  const updateTeamMember = (index, field, value) => {
    setTeamMembers((prev) => prev.map((member, i) => i === index ? { ...member, [field]: value } : member));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedEventId) {
      setErrorMessage('Please select an event to register.');
      return;
    }

    if (!formData.full_name || !formData.email || !formData.phone || !formData.course) {
      setErrorMessage('Please complete all required fields (*).');
      return;
    }

    const chosenEvent = events.find((ev) => String(ev.id) === String(selectedEventId));
    if (!chosenEvent) {
      setErrorMessage('Selected event not found. Please try again.');
      return;
    }

    // Enforce registration_mode === 'external' — redirect to external URL
    if (chosenEvent.registration_mode === 'external' && chosenEvent.external_reg_url) {
      window.open(chosenEvent.external_reg_url, '_blank', 'noopener,noreferrer');
      setErrorMessage('This event uses an external registration form. Redirecting...');
      return;
    }

    const evState = getEventState(chosenEvent, nowMs);
    if (evState.isCompleted) {
      setErrorMessage('This event has already ended.');
      return;
    }

    // Enforce registration_mode === 'closed' or crossed deadline
    if (evState.isRegistrationClosed) {
      setErrorMessage(
        evState.isDeadlinePassed
          ? 'The registration deadline for this event has passed.'
          : evState.isFull
          ? 'All available seats for this event have been filled.'
          : 'Registrations for this event are currently closed. Please check back later.'
      );
      return;
    }

    if (chosenEvent.is_paid) {
      if (String(upiSettings.payments_enabled) !== '1' || !upiSettings.upi_id) {
        setErrorMessage('Direct UPI payments are currently unavailable. Please contact the organizer.');
        return;
      }
      if (!utr.trim() || !screenshotUrl) {
        setErrorMessage('Enter the UTR/Transaction ID and upload the payment screenshot.');
        return;
      }
      setSubmitting(true);
      const result = await api.submitUpiPayment({
        event_id: chosenEvent.id,
        ...formData,
        team_members: teamMembers,
        utr: utr.trim(),
        screenshot_url: screenshotUrl
      });
      setSubmitting(false);
      if (result.success) {
        setPaymentStatus({ status: 'pending', utr: utr.trim() });
        notifyDataChanged('upi_payments');
      } else {
        setErrorMessage(result.message || 'Payment submission failed.');
      }
      return;
    }

    setSubmitting(true);
    const payload = {
      event_id: Number(selectedEventId),
      event_title: chosenEvent.title || 'E-Cell Flagship Event',
      ...formData,
      team_members: teamMembers
    };

    const res = await api.registerForEvent(payload);
    setSubmitting(false);

    if (res.success && res.data) {
      setRegisteredResult(res.data);
      notifyDataChanged('registrations');
      notifyDataChanged('events');
    } else {
      setErrorMessage(res.message || 'Registration failed. Please check your details and try again.');
    }
  };

  const handleReset = () => {
    setRegisteredResult(null);
    setFormData({
      full_name: '',
      email: '',
      phone: '',
      college: 'DAV College, Jalandhar',
      course: '',
      semester_year: '1st Year',
      student_id: '',
      linkedin_url: '',
      startup_idea: '',
      team_name: '',
      team_size: 2
    });
  };

  return (
    <div className="pt-28 pb-20 min-h-screen bg-white text-slate-900">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        {registeredResult ? (
          <RegistrationReceipt data={registeredResult} onReset={handleReset} />
        ) : (
          <>
            {/* Header */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-blue-600 block">
                Event Registration Portal
              </span>
              <h1 className="font-display font-black text-3xl sm:text-4xl text-slate-900 tracking-tight">
                GET YOUR DELEGATE PASS
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Fill in the details below to generate your unique verified entry pass for E-Cell DAV events.
              </p>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Registration Form */}
            <form onSubmit={handleSubmit} className="ui-card p-6 sm:p-8 bg-white border border-slate-200 space-y-6">
              
              {/* Select Event */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span>Select Event *</span>
                </label>
                {loadingEvents ? (
                  <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                ) : (
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="" disabled>-- Select an Open Event --</option>
                    {events.map((ev) => {
                      const st = getEventState(ev, nowMs);
                      const disabled = !st.canRegister;
                      return (
                        <option key={ev.id} value={ev.id} disabled={disabled}>
                          {ev.title} ({ev.category}) • {new Date(ev.event_date).toLocaleDateString()}
                          {st.isLive && st.canRegister ? ' [LIVE]' : ''}
                          {st.isRegistrationClosed ? ` [${st.badge.label}]` : ev.available_seats != null ? ` • ${ev.available_seats} seats left` : ''}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              {chosenEvent && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    {chosenEvent.poster_url && (
                      <img src={chosenEvent.poster_url} alt="" className="w-14 h-14 rounded-xl object-cover border border-slate-200" />
                    )}
                    <img src={assets.logo} alt="E-Cell DAV" className="w-14 h-14 rounded-xl object-contain border border-slate-200 bg-white p-1" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">{chosenEvent.title}</div>
                      {chosenEvent.is_paid ? (
                        <div className="text-sm font-black text-blue-700 mt-1">Registration Fee: ₹{Number(chosenEvent.fee_amount || 0).toFixed(2)}</div>
                      ) : (
                        <div className="text-xs text-emerald-700 font-bold mt-1">Free event</div>
                      )}
                      {chosenEvent.max_seats > 0 && (
                        <div className={`text-xs font-bold mt-1 ${chosenEvent.available_seats === 0 ? 'text-rose-700' : 'text-slate-700'}`}>
                          {chosenEvent.available_seats === 0 ? 'All seats filled' : `${chosenEvent.available_seats} of ${chosenEvent.max_seats} seats available`}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {chosenEvent?.is_paid && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5 space-y-4">
                  <div>
                    <h3 className="font-bold text-slate-900">Direct UPI Payment</h3>
                    <p className="text-[11px] text-slate-500 mt-1">Pay manually, then submit proof for admin verification. No payment is marked successful automatically.</p>
                  </div>
                  {String(upiSettings.payments_enabled) === '1' && upiSettings.upi_id ? (
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-center">
                      <div className="space-y-2">
                        <div className="text-xs text-slate-600">UPI ID</div>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm font-bold text-slate-900 break-all">{upiSettings.upi_id}</code>
                          <button type="button" onClick={copyUpiId} className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">Copy</button>
                        </div>
                        <div className="text-sm font-black text-blue-700">Amount: ₹{Number(chosenEvent.fee_amount || 0).toFixed(2)}</div>
                        <button type="button" onClick={openUpiIntent} className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">Pay Now with UPI</button>
                      </div>
                      {(chosenEvent.payment_qr_url || upiSettings.upi_qr_url) && (
                        <img src={chosenEvent.payment_qr_url || upiSettings.upi_qr_url} alt="UPI QR code" className="w-36 h-36 object-contain rounded-xl bg-white border border-slate-200 p-2 mx-auto" />
                      )}
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">Direct UPI payments are currently disabled or not configured.</div>
                  )}
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">UTR / Transaction ID *</label>
                      <input value={utr} onChange={(e) => setUtr(e.target.value)} required className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm" placeholder="Enter 12+ digit UTR" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1.5">Payment Screenshot *</label>
                      {screenshotUrl ? (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl bg-white border border-emerald-200 p-3 shadow-xs">
                          <img
                            src={screenshotUrl}
                            alt="Payment Screenshot Preview"
                            className="w-24 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>Screenshot attached</span>
                            </div>
                            {screenshotName && (
                              <p className="text-[11px] text-slate-500 truncate">{screenshotName}</p>
                            )}
                            <div className="flex items-center gap-3 pt-1">
                              <label className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer">
                                Replace Image
                                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingScreenshot} onChange={handleScreenshotUpload} className="hidden" />
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setScreenshotUrl('');
                                  setScreenshotName('');
                                }}
                                className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <label className={`w-full rounded-2xl border-2 border-dashed border-blue-300 bg-white hover:bg-blue-50/70 p-5 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors ${uploadingScreenshot ? 'opacity-60 cursor-not-allowed' : ''}`}>
                          {uploadingScreenshot ? (
                            <>
                              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                              <span className="text-xs font-bold text-blue-700">Uploading payment screenshot...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-6 h-6 text-blue-600" />
                              <span className="text-xs font-bold text-slate-800">Click to upload payment screenshot</span>
                              <span className="text-[10px] text-slate-400">JPG, PNG, or WEBP (max 10 MB)</span>
                            </>
                          )}
                          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingScreenshot} onChange={handleScreenshotUpload} className="hidden" />
                        </label>
                      )}
                    </div>
                  </div>
                  {paymentStatus && (
                    <div className={`text-xs font-bold rounded-xl p-3 ${paymentStatus.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : paymentStatus.status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}>
                      Payment status: {paymentStatus.status?.toUpperCase()}
                    </div>
                  )}
                </div>
              )}

              {chosenEvent?.participation_type === 'team' && (
                <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Team Name *</label>
                      <input name="team_name" value={formData.team_name} onChange={handleChange} required className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm" placeholder="Enter team name" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Team Size ({chosenEvent.team_min_size || 2}-{chosenEvent.team_max_size || 4}) *</label>
                      <input name="team_size" type="number" min={chosenEvent.team_min_size || 2} max={chosenEvent.team_max_size || 4} value={formData.team_size} onChange={handleTeamSizeChange} required className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">The participant details below are for the team leader. Add the remaining team members here.</p>
                  {teamMembers.map((member, index) => (
                    <div key={index} className="rounded-xl border border-violet-200 bg-white p-3 space-y-3">
                      <div className="text-xs font-bold text-violet-700">Team Member {index + 2}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          ['name', 'Full Name *', 'text'],
                          ['email', 'Email *', 'email'],
                          ['phone', 'Phone *', 'tel'],
                          ['course', 'Course / Department *', 'text']
                        ].map(([field, label, type]) => (
                          <div key={field}>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">{label}</label>
                            <input type={type} value={member[field] || ''} onChange={(e) => updateTeamMember(index, field, e.target.value)} required className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Personal Details */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="font-display font-bold text-sm text-slate-900 uppercase">
                  Personal Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">Full Name *</label>
                    <input
                      type="text"
                      name="full_name"
                      placeholder="e.g. Priya Sharma"
                      value={formData.full_name}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">Email Address *</label>
                    <input
                      type="email"
                      name="email"
                      placeholder="e.g. priya@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">Contact (WhatsApp / Phone) *</label>
                    <input
                      type="tel"
                      name="phone"
                      placeholder="+91 9876543210"
                      value={formData.phone}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">LinkedIn Profile (Optional)</label>
                    <input
                      type="url"
                      name="linkedin_url"
                      placeholder="https://linkedin.com/in/username"
                      value={formData.linkedin_url}
                      onChange={handleChange}
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Academic Information */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="font-display font-bold text-sm text-slate-900 uppercase">
                  Academic Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">College / Institution *</label>
                    <input
                      type="text"
                      name="college"
                      value={formData.college}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">Class / Course *</label>
                    <input
                      type="text"
                      name="course"
                      placeholder="e.g. B.Com / BCA / BBA / B.Sc"
                      value={formData.course}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">Year / Semester *</label>
                    <select
                      name="semester_year"
                      value={formData.semester_year}
                      onChange={handleChange}
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year (PG / Engg)</option>
                      <option value="Postgraduate">Postgraduate</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-600 text-xs font-semibold mb-1 block">Student Roll ID (Optional)</label>
                    <input
                      type="text"
                      name="student_id"
                      placeholder="e.g. DAV-2024-104"
                      value={formData.student_id}
                      onChange={handleChange}
                      className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Startup Note */}
              <div>
                <label className="text-slate-600 text-xs font-semibold mb-1 block">
                  Have an early startup concept or prototype? (Optional)
                </label>
                <textarea
                  name="startup_idea"
                  rows={2}
                  placeholder="Briefly describe your idea or problem (Optional)..."
                  value={formData.startup_idea}
                  onChange={handleChange}
                  className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white text-xs uppercase tracking-wider shadow-sm transition-all flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Confirm & Generate Digital Pass</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </>
        )}

      </div>
    </div>
  );
}
