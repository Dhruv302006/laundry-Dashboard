import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const LaundryDashboard = () => {
  const { user, logout, authFetch } = useAuth();

  // Unified State from Database
  const [slots, setSlots] = useState([]);
  const [analytics, setAnalytics] = useState({
    totalLoads: 0,
    activeMachines: 0,
    averageDuration: 30,
    machineStats: [],
    peakHours: []
  });
  const [loading, setLoading] = useState(true);

  // Form Field Tracking States
  const [formData, setFormData] = useState({
    name: user?.name || '',
    roomNo: '',
    hostel: 'Aravali',
    floor: '0',
    wmNo: '1',
    time: ''
  });

  // UI Active Section/Toggle Hooks
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'book' | 'history'
  const [timingModal, setTimingModal] = useState({ isOpen: false, slotId: null });
  const [endTimeInput, setEndTimeInput] = useState('30');
  
  // Custom Toast State
  const [toasts, setToasts] = useState([]);

  // Toast Generator
  const showToast = (title, message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, title, message, type }]);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // HTML5 Desktop Notification Helper
  const triggerNotification = (title, body) => {
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  // Fetch all slots and analytics from database
  const fetchDashboardData = useCallback(async () => {
    try {
      const slotsResponse = await authFetch('/api/slots');
      if (slotsResponse.ok) {
        const slotsData = await slotsResponse.json();
        setSlots(slotsData);
      }

      const analyticsResponse = await authFetch('/api/analytics');
      if (analyticsResponse.ok) {
        const analyticsData = await analyticsResponse.json();
        setAnalytics(analyticsData);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      showToast('Connection Error', 'Could not refresh latest slots data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    fetchDashboardData();
    // Poll data every 6 seconds to keep in sync with other clients
    const pollingInterval = setInterval(fetchDashboardData, 6000);

    // Request Notification Permissions on load 
    if (Notification.permission !== 'granted' && Notification.permission !== 'denied') {
      Notification.requestPermission();
    }

    return () => clearInterval(pollingInterval);
  }, [fetchDashboardData]);

  // Update formData name if authenticated user object loads
  useEffect(() => {
    if (user?.name) {
      setFormData(prev => ({ ...prev, name: user.name }));
    }
  }, [user]);

  // Real-time Countdown & Expiry Engine on local client state
  useEffect(() => {
    const ticker = setInterval(() => {
      const now = Date.now();
      let stateChanged = false;

      const updatedSlots = slots.map(slot => {
        // Handle expiration countdown for booked slots awaiting verification
        if (slot.status === 'booked' && slot.expiryTime && now > slot.expiryTime) {
          stateChanged = true;
          triggerNotification('Slot Cancelled', `Your scheduled reservation at ${slot.time} expired due to inactivity.`);
          showToast('Slot Expired', `Booking for ${slot.name} was auto-cancelled.`, 'warning');
          return { ...slot, status: 'cancelled' };
        }

        // Handle countdown validation termination for active cycles
        if (slot.status === 'ongoing' && slot.cycleEndTime && now > slot.cycleEndTime) {
          stateChanged = true;
          triggerNotification('Cycle Complete', `Washing Machine #${slot.wmNo} has finished its run!`);
          showToast('Cycle Finished', `Machine #${slot.wmNo} completed its wash cycle!`, 'success');
          return { ...slot, status: 'completed' };
        }

        return slot;
      });

      if (stateChanged) {
        setSlots(updatedSlots);
        // Refresh server database state in background
        fetchDashboardData();
      }
    }, 1000);

    return () => clearInterval(ticker);
  }, [slots, fetchDashboardData]);

  // Handle Form Submission Validation Checks
  const handleCreateBooking = async (e) => {
    e.preventDefault();
    const { name, roomNo, hostel, floor, time } = formData;

    if (!name || !roomNo || !hostel || !floor || !time) {
      showToast('Validation Error', 'Please populate all submission values!', 'warning');
      return;
    }

    try {
      const response = await authFetch('/api/slots', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      const data = await response.json();

      if (response.ok) {
        showToast('Slot Reserved', `Successfully registered slot at ${time}`, 'success');
        triggerNotification('Slot Reserved', `Successfully registered slot at ${time}`);
        // Reset form except defaults
        setFormData(prev => ({ ...prev, roomNo: '', time: '' }));
        fetchDashboardData();
        setActiveTab('dashboard');
      } else {
        showToast('Booking Rejected', data.error || 'Failed to book slot', 'error');
      }
    } catch (err) {
      console.error('Booking error:', err);
      showToast('Network Error', 'Could not establish connection to booking servers.', 'error');
    }
  };

  const handleOpenTimingModal = (id) => {
    setTimingModal({ isOpen: true, slotId: id });
  };

  // Convert booked slot into ongoing cycle structure
  const handleStartCycle = async () => {
    const durationMinutes = parseInt(endTimeInput);
    if (isNaN(durationMinutes) || durationMinutes <= 0) {
      showToast('Invalid Duration', 'Please enter a valid number of minutes.', 'warning');
      return;
    }

    try {
      const response = await authFetch(`/api/slots/${timingModal.slotId}/start`, {
        method: 'POST',
        body: JSON.stringify({ duration: durationMinutes })
      });
      const data = await response.json();

      if (response.ok) {
        showToast('Cycle Activated', `Washing machine countdown is now live!`, 'success');
        triggerNotification('Cycle Started', `Washing machine run for ${durationMinutes}m has started.`);
        setTimingModal({ isOpen: false, slotId: null });
        fetchDashboardData();
        setActiveTab('dashboard');
      } else {
        showToast('Start Failed', data.error || 'Could not start cycle', 'error');
      }
    } catch (err) {
      console.error('Start cycle error:', err);
      showToast('Network Error', 'Connection failed while initiating cycle.', 'error');
    }
  };

  const handleCancelBooking = async (id) => {
    try {
      const response = await authFetch(`/api/slots/${id}/cancel`, {
        method: 'POST'
      });
      if (response.ok) {
        showToast('Booking Cancelled', 'Slot reservation was successfully withdrawn.', 'info');
        fetchDashboardData();
      } else {
        const data = await response.json();
        showToast('Cancellation Failed', data.error || 'Could not withdraw booking', 'error');
      }
    } catch (err) {
      console.error('Cancel booking error:', err);
      showToast('Network Error', 'Could not sync cancellation request with servers.', 'error');
    }
  };

  // Calculate dynamic remaining string text blocks
  const getRemainingTimeText = (cycleEndTime) => {
    const diff = cycleEndTime - Date.now();
    if (diff <= 0) return '00:00';
    const totalSecs = Math.floor(diff / 1000);
    const mins = Math.floor(totalSecs / 60).toString().padStart(2, '0');
    const secs = (totalSecs % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  // Helper to determine status color tags
  const getStatusBadge = (status) => {
    switch (status) {
      case 'booked':
        return <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 uppercase tracking-wider">Queued</span>;
      case 'ongoing':
        return <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-orange-500/10 border border-orange-500/20 text-orange-400 uppercase tracking-wider animate-pulse">Washing</span>;
      case 'completed':
        return <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-green-500/10 border border-green-500/20 text-green-400 uppercase tracking-wider">Finished</span>;
      case 'cancelled':
        return <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-zinc-800 border border-zinc-700 text-zinc-500 uppercase tracking-wider">Withdrawn</span>;
      default:
        return null;
    }
  };

  // Define details for the 6 washing machines
  const machines = Array.from({ length: 6 }, (_, i) => {
    const wmNoStr = String(i + 1);
    // Find slot assigned to this machine that is active (either ongoing or queued)
    const activeSlot = slots.find(s => s.wmNo === wmNoStr && (s.status === 'booked' || s.status === 'ongoing'));
    return {
      id: wmNoStr,
      activeSlot
    };
  });

  return (
    <div className="min-h-screen bg-[#08080a] text-zinc-100 flex flex-col font-sans relative">
      {/* Background Decorative Blobs */}
      <div className="absolute top-0 right-1/4 w-[300px] h-[300px] rounded-full bg-orange-600/5 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-10 left-1/4 w-[400px] h-[400px] rounded-full bg-indigo-600/5 blur-[120px] pointer-events-none" />

      {/* Top Banner Navigation Bar */}
      <header className="bg-zinc-900/50 backdrop-blur-md border-b border-zinc-850 px-6 py-4 flex justify-between items-center shadow-lg relative z-10">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌀</span>
            <h1 className="text-xl font-black text-white tracking-tight font-outfit">IITH Laundry Hub</h1>
          </div>
          <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-wider mt-0.5">
            Student Profile: <span className="text-orange-400 font-semibold">{user?.name}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={fetchDashboardData}
            className="p-2 bg-zinc-800/40 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition border border-zinc-800/50"
            title="Refresh Dashboard"
          >
            🔄
          </button>
          <button 
            onClick={logout} 
            className="px-4 py-2 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white font-extrabold text-xs rounded-xl transition border border-red-500/20 active:scale-[0.98]"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Primary Workspace Sections Navigation Splitters */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 md:grid-cols-4 gap-6 relative z-10">
        
        {/* Navigation Sidebar Panel */}
        <div className="md:col-span-1 flex flex-row md:flex-col gap-2.5 overflow-x-auto pb-2.5 md:pb-0 no-scrollbar">
          <button 
            onClick={() => setActiveTab('dashboard')} 
            className={`w-full py-3.5 px-4 rounded-2xl font-bold text-sm text-left transition-all duration-200 flex items-center gap-2.5 whitespace-nowrap ${
              activeTab === 'dashboard' 
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/15' 
                : 'bg-zinc-900/40 backdrop-blur border border-zinc-850 text-zinc-400 hover:text-white hover:bg-zinc-900/60'
            }`}
          >
            <span className="text-base">📊</span>
            <span>Dashboard & Bay</span>
          </button>

          <button 
            onClick={() => setActiveTab('book')} 
            className={`w-full py-3.5 px-4 rounded-2xl font-bold text-sm text-left transition-all duration-200 flex items-center gap-2.5 whitespace-nowrap ${
              activeTab === 'book' 
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/15' 
                : 'bg-zinc-900/40 backdrop-blur border border-zinc-850 text-zinc-400 hover:text-white hover:bg-zinc-900/60'
            }`}
          >
            <span className="text-base">📝</span>
            <span>Book New Slot</span>
          </button>

          <button 
            onClick={() => setActiveTab('history')} 
            className={`w-full py-3.5 px-4 rounded-2xl font-bold text-sm text-left transition-all duration-200 flex items-center justify-between gap-2.5 whitespace-nowrap ${
              activeTab === 'history' 
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/15' 
                : 'bg-zinc-900/40 backdrop-blur border border-zinc-850 text-zinc-400 hover:text-white hover:bg-zinc-900/60'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-base">🕒</span>
              <span>Usage Logs</span>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              activeTab === 'history' ? 'bg-orange-650 text-white' : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
            }`}>
              {slots.length}
            </span>
          </button>
        </div>

        {/* Dynamic Panels Output Context Switcher Containers */}
        <div className="md:col-span-3">
          {loading ? (
            <div className="h-64 flex flex-col justify-center items-center gap-4 bg-zinc-900/30 backdrop-blur border border-zinc-850 rounded-3xl">
              <svg className="animate-spin h-8 w-8 text-orange-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-zinc-550 text-xs font-semibold uppercase tracking-wider">Synchronizing with Cloud DB...</span>
            </div>
          ) : (
            <>
              {/* --- TAB 1: MAIN DASHBOARD VIEW --- */}
              {activeTab === 'dashboard' && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Dashboard Metrics Statistics Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 p-4 rounded-2xl">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Active Cycles</p>
                      <h3 className="text-2xl font-black text-orange-400 mt-1">{analytics.activeMachines} <span className="text-xs text-zinc-500 font-normal">running</span></h3>
                    </div>
                    <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 p-4 rounded-2xl">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Machines Available</p>
                      <h3 className="text-2xl font-black text-green-400 mt-1">{6 - analytics.activeMachines} <span className="text-xs text-zinc-500 font-normal">free</span></h3>
                    </div>
                    <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 p-4 rounded-2xl">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Completed Wash Loads</p>
                      <h3 className="text-2xl font-black text-indigo-400 mt-1">{analytics.totalLoads} <span className="text-xs text-zinc-500 font-normal">total</span></h3>
                    </div>
                    <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 p-4 rounded-2xl">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Avg Wash Runtime</p>
                      <h3 className="text-2xl font-black text-amber-400 mt-1">{analytics.averageDuration} <span className="text-xs text-zinc-500 font-normal">mins</span></h3>
                    </div>
                  </div>

                  {/* Visual Machine Bay Grid */}
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-lg font-extrabold text-white font-outfit">Machine Bay Layout</h2>
                      <span className="text-xs text-zinc-400">Interactive live status</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {machines.map(machine => {
                        const isOccupied = !!machine.activeSlot;
                        const status = isOccupied ? machine.activeSlot.status : 'available';
                        
                        return (
                          <div 
                            key={machine.id} 
                            className={`bg-zinc-900/40 backdrop-blur border rounded-2xl p-5 relative overflow-hidden transition-all duration-300 flex flex-col justify-between min-h-[220px] ${
                              status === 'ongoing' 
                                ? 'border-orange-500/30 shadow-lg shadow-orange-500/5' 
                                : status === 'booked' 
                                  ? 'border-yellow-500/20' 
                                  : 'border-zinc-850 hover:border-zinc-800'
                            }`}
                          >
                            {/* Running indicator pulse strip */}
                            {status === 'ongoing' && (
                              <div className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-orange-500 to-amber-500 animate-pulse" />
                            )}
                            {status === 'booked' && (
                              <div className="absolute top-0 right-0 left-0 h-[3px] bg-yellow-500/80" />
                            )}

                            {/* Header details */}
                            <div className="flex justify-between items-start">
                              <div>
                                <h3 className="font-extrabold text-sm text-zinc-300">Washing Machine #{machine.id}</h3>
                                <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-0.5">Hardware Bay</p>
                              </div>
                              {status === 'available' ? (
                                <span className="px-2 py-0.5 rounded text-[9px] font-extrabold bg-green-500/10 border border-green-500/20 text-green-400 uppercase tracking-wider">Available</span>
                              ) : (
                                getStatusBadge(status)
                              )}
                            </div>

                            {/* Center Section: Graphic Animation / Status details */}
                            <div className="my-4 flex items-center gap-4">
                              {/* Animated Washing Machine SVG */}
                              <div className={`w-14 h-16 bg-zinc-950 border border-zinc-800 rounded-lg relative flex items-center justify-center p-1.5 shadow-inner ${
                                status === 'ongoing' ? 'animate-shake-slight' : ''
                              }`}>
                                {/* Controls bar */}
                                <div className="absolute top-1 left-1.5 right-1.5 h-1.5 flex justify-between items-center border-b border-zinc-800 pb-0.5">
                                  <div className="w-1.5 h-1 rounded-full bg-zinc-850" />
                                  <div className="w-4 h-0.5 bg-zinc-850 rounded" />
                                  <div className={`w-1 h-1 rounded-full ${status === 'ongoing' ? 'bg-orange-500' : 'bg-zinc-800'}`} />
                                </div>
                                {/* Washing Machine Drum Circle */}
                                <div className={`w-9 h-9 rounded-full border-2 border-dashed flex items-center justify-center ${
                                  status === 'ongoing' 
                                    ? 'border-orange-550/60 animate-spin-slow bg-orange-500/5' 
                                    : 'border-zinc-800 bg-zinc-900/30'
                                }`}>
                                  {/* Water bubbles inside drum */}
                                  <div className={`w-4 h-4 rounded-full border border-dotted ${
                                    status === 'ongoing' ? 'border-amber-400/40' : 'border-zinc-800'
                                  }`} />
                                </div>
                              </div>

                              {/* Live Status text description */}
                              <div className="flex-1 min-w-0">
                                {status === 'available' ? (
                                  <p className="text-xs text-zinc-550 font-medium">Ready for bookings. Run cycles directly.</p>
                                ) : (
                                  <>
                                    <h4 className="font-extrabold text-xs text-white truncate">{machine.activeSlot.name}</h4>
                                    <p className="text-[10px] text-zinc-400 mt-0.5 truncate">Room {machine.activeSlot.roomNo} ({machine.activeSlot.hostel})</p>
                                    
                                    {status === 'ongoing' && (
                                      <p className="text-base font-black text-white font-mono mt-1 tracking-wider">
                                        {getRemainingTimeText(machine.activeSlot.cycleEndTime)}
                                      </p>
                                    )}

                                    {status === 'booked' && (
                                      <p className="text-[10px] text-yellow-500 font-semibold mt-1.5 flex items-center gap-1">
                                        <span>⏰ Target:</span> 
                                        <strong>{machine.activeSlot.time}</strong>
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Footer actions */}
                            <div className="border-t border-zinc-850/50 pt-3 mt-1 flex justify-end">
                              {status === 'available' && (
                                <button 
                                  onClick={() => {
                                    setFormData(prev => ({ ...prev, wmNo: machine.id }));
                                    setActiveTab('book');
                                  }}
                                  className="w-full py-1.5 bg-zinc-800/40 hover:bg-orange-550 hover:text-white border border-zinc-800/80 hover:border-orange-500 text-zinc-400 font-bold text-[10px] uppercase tracking-wider rounded-xl transition"
                                >
                                  Book Machine
                                </button>
                              )}

                              {status === 'booked' && (
                                <div className="grid grid-cols-2 gap-2 w-full">
                                  <button 
                                    onClick={() => handleCancelBooking(machine.activeSlot.id)}
                                    className="py-1.5 bg-red-950/20 hover:bg-red-900 border border-red-500/10 text-red-400 hover:text-white text-[10px] font-bold rounded-xl transition"
                                  >
                                    Cancel
                                  </button>
                                  <button 
                                    onClick={() => handleOpenTimingModal(machine.activeSlot.id)}
                                    className="py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-extrabold rounded-xl transition flex items-center justify-center gap-1 shadow-sm"
                                  >
                                    Start ⚡
                                  </button>
                                </div>
                              )}

                              {status === 'ongoing' && (
                                <button 
                                  onClick={() => handleCancelBooking(machine.activeSlot.id)}
                                  className="w-full py-1.5 bg-zinc-950/40 hover:bg-red-950 hover:text-red-400 hover:border-red-900/50 text-zinc-550 border border-zinc-850 text-[10px] font-bold rounded-xl transition"
                                >
                                  Stop Cycle
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hourly peak analytics layout charts */}
                  <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 rounded-2xl p-5">
                    <h3 className="text-sm font-extrabold text-white mb-1.5 font-outfit">Usage Peak Loadings</h3>
                    <p className="text-[10px] text-zinc-500 mb-4 uppercase tracking-wider">Peak Hours Frequency Distribution</p>
                    
                    {analytics.peakHours.length === 0 ? (
                      <div className="text-center py-6 text-zinc-500 text-xs font-medium">
                        Log data is insufficient to compute usage charts.
                      </div>
                    ) : (
                      <div className="space-y-3.5">
                        {analytics.peakHours.map((slot, index) => {
                          // Find max usage to compute percentages
                          const maxCount = Math.max(...analytics.peakHours.map(s => s.count)) || 1;
                          const percent = Math.min(100, Math.round((slot.count / maxCount) * 100));
                          
                          return (
                            <div key={index} className="flex items-center gap-3">
                              <span className="w-12 text-right text-xs font-bold text-zinc-450 font-mono">{slot.time}</span>
                              <div className="flex-1 h-3.5 bg-zinc-950/60 rounded-full overflow-hidden p-0.5 border border-zinc-900">
                                <div 
                                  className="h-full bg-gradient-to-r from-orange-550 to-amber-500 rounded-full transition-all duration-500" 
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="w-14 text-left text-[10px] font-extrabold text-orange-400 font-mono">{slot.count} load{slot.count > 1 ? 's' : ''}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                </div>
              )}

              {/* --- TAB 2: BOOK SLOT FORM --- */}
              {activeTab === 'book' && (
                <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 rounded-3xl p-6 shadow-xl animate-fade-in">
                  <h2 className="text-lg font-extrabold text-white mb-1 font-outfit">Input Reservation Variables</h2>
                  <p className="text-[10.5px] text-zinc-500 uppercase tracking-widest mb-6">Schedule a physical slot allocation</p>
                  
                  <form onSubmit={handleCreateBooking} className="space-y-5">
                    
                    {/* User profile parameters */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 mb-1.5">Your Name</label>
                        <input 
                          type="text" 
                          placeholder="Your Name" 
                          value={formData.name} 
                          onChange={e => setFormData({ ...formData, name: e.target.value })} 
                          className="w-full bg-zinc-950/80 border border-zinc-850 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white font-medium" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 mb-1.5">Room Number</label>
                        <input 
                          type="text" 
                          placeholder="e.g. 402" 
                          value={formData.roomNo} 
                          onChange={e => setFormData({ ...formData, roomNo: e.target.value })} 
                          className="w-full bg-zinc-950/80 border border-zinc-850 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white font-medium" 
                        />
                      </div>
                    </div>

                    {/* Location fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 mb-1.5">Hostel Block</label>
                        <select 
                          value={formData.hostel} 
                          onChange={e => setFormData({ ...formData, hostel: e.target.value })}
                          className="w-full bg-zinc-950/80 border border-zinc-850 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white font-medium"
                        >
                          <option value="Aravali">Aravali Block</option>
                          <option value="Vindhya">Vindhya Block</option>
                          <option value="Nilgiri">Nilgiri Block</option>
                          <option value="Karakoram">Karakoram Block</option>
                          <option value="Kanchanjunga">Kanchanjunga Block</option>
                          <option value="Block A">Block-A</option>
                          <option value="Block B">Block-B</option>
                          <option value="Block C">Block-C</option>
                          <option value="Block D">Block-D</option>
                          <option value="Block E">Block-E</option>
                          <option value="ODH-1">ODH-1</option>
                          <option value="ODH-2">ODH-2</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 mb-1.5">Floor Level</label>
                        <select 
                          value={formData.floor} 
                          onChange={e => setFormData({ ...formData, floor: e.target.value })}
                          className="w-full bg-zinc-950/80 border border-zinc-850 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white font-medium"
                        >
                          <option value="0">Ground Floor</option>
                          <option value="1">1st Floor</option>
                          <option value="2">2nd Floor</option>
                          <option value="3">3rd Floor</option>
                          <option value="4">4th Floor</option>
                          <option value="5">5th Floor</option>
                        </select>
                      </div>
                    </div>

                    {/* Machine selection row */}
                    <div>
                      <label className="block text-xs font-bold text-zinc-400 mb-2">Select Machine hardware</label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {Array.from({ length: 6 }, (_, idx) => {
                          const num = String(idx + 1);
                          return (
                            <button 
                              key={num}
                              type="button" 
                              onClick={() => setFormData({ ...formData, wmNo: num })} 
                              className={`p-3 border rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
                                formData.wmNo === num 
                                  ? 'border-orange-500 bg-orange-500/10 text-orange-400 shadow-sm shadow-orange-500/5' 
                                  : 'border-zinc-850 bg-zinc-950/50 text-zinc-450 hover:text-white hover:border-zinc-800'
                              }`}
                            >
                              🌀 #{num}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Timing presets & inputs */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-zinc-400 mb-1.5">Target Start Hour</label>
                        <input 
                          type="time" 
                          value={formData.time} 
                          onChange={e => setFormData({ ...formData, time: e.target.value })} 
                          className="w-full bg-zinc-950/80 border border-zinc-850 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white font-medium font-mono" 
                        />
                      </div>
                      {/* Presets suggestions buttons */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {['08:00', '10:30', '14:00', '16:30', '19:00', '21:30'].map(t => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, time: t }))}
                            className="px-2.5 py-1 text-[10px] font-bold rounded-lg border border-zinc-850 bg-zinc-950/30 hover:border-zinc-700 text-zinc-450 hover:text-zinc-200 transition"
                          >
                            🕒 {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      className="w-full py-4 bg-gradient-to-r from-orange-555 to-amber-500 hover:from-orange-600 hover:to-amber-600 font-extrabold text-white text-sm rounded-xl transition shadow-lg shadow-orange-950/15 active:scale-[0.99] mt-4"
                    >
                      Commit System Reservation
                    </button>
                  </form>
                </div>
              )}

              {/* --- TAB 3: BOOKING HISTORY / ACTIVITY LOGS --- */}
              {activeTab === 'history' && (
                <div className="bg-zinc-900/40 backdrop-blur border border-zinc-850 rounded-3xl p-5 shadow-xl animate-fade-in space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-white font-outfit">Historical Booking Logs</h2>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-0.5">Database audit trail for laundry operations</p>
                  </div>

                  {slots.length === 0 ? (
                    <div className="text-center py-12 text-zinc-550 text-sm">
                      No logs found in the database.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-zinc-850 text-zinc-500 font-bold uppercase tracking-wider">
                            <th className="py-3 px-2">Student</th>
                            <th className="py-3 px-2">Location</th>
                            <th className="py-3 px-2">Machine</th>
                            <th className="py-3 px-2">Schedule</th>
                            <th className="py-3 px-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-850/50">
                          {slots.map(slot => (
                            <tr key={slot.id} className="hover:bg-zinc-900/20 transition-colors">
                              <td className="py-3 px-2">
                                <p className="font-extrabold text-zinc-200">{slot.name}</p>
                                <p className="text-[10px] text-zinc-500 font-medium">Room {slot.roomNo}</p>
                              </td>
                              <td className="py-3 px-2 text-zinc-400 font-medium">
                                {slot.hostel} Block
                                <span className="block text-[10px] text-zinc-500">Floor {slot.floor}</span>
                              </td>
                              <td className="py-3 px-2">
                                <span className="font-extrabold font-mono text-orange-400 bg-orange-950/10 border border-orange-500/10 px-2 py-0.5 rounded-md">
                                  #{slot.wmNo}
                                </span>
                              </td>
                              <td className="py-3 px-2 text-zinc-300 font-mono font-medium">
                                {slot.time}
                                {slot.duration && (
                                  <span className="block text-[10px] text-zinc-500 font-sans">{slot.duration}m duration</span>
                                )}
                              </td>
                              <td className="py-3 px-2">
                                {getStatusBadge(slot.status)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Cycle Duration Activation Config Pop-up Modal */}
      {timingModal.isOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm z-50 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-850 w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-scale-up">
            <h3 className="text-base font-extrabold text-white font-outfit mb-1">Select Wash Cycle Program</h3>
            <p className="text-xs text-zinc-450 mb-5">Select a preset program or specify running duration.</p>
            
            {/* Quick Presets Selectors */}
            <div className="grid grid-cols-2 gap-2 mb-5">
              {[
                { name: '⚡ Quick Wash', time: '15' },
                { name: '👕 Standard Wash', time: '30' },
                { name: '🌀 Heavy Wash', time: '45' },
                { name: '🛌 Bedding/Sheets', time: '60' }
              ].map(preset => (
                <button
                  key={preset.time}
                  onClick={() => setEndTimeInput(preset.time)}
                  className={`p-3.5 border rounded-2xl text-[11px] font-extrabold text-left transition-all ${
                    endTimeInput === preset.time
                      ? 'border-orange-500 bg-orange-550/10 text-orange-400'
                      : 'border-zinc-800 bg-zinc-950/40 text-zinc-450 hover:border-zinc-700'
                  }`}
                >
                  <p className="font-extrabold">{preset.name}</p>
                  <p className="text-[10px] text-zinc-500 font-medium font-mono mt-0.5">{preset.time} minutes</p>
                </button>
              ))}
            </div>

            {/* Custom Input */}
            <div className="mb-6">
              <label className="block text-xs font-bold text-zinc-450 mb-2">Or enter manual minutes</label>
              <input 
                type="number" 
                placeholder="Duration (minutes)" 
                value={endTimeInput} 
                onChange={e => setEndTimeInput(e.target.value)} 
                className="w-full bg-zinc-950 border border-zinc-850 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white text-center font-bold font-mono" 
              />
            </div>

            {/* Actions buttons */}
            <div className="grid grid-cols-2 gap-3 border-t border-zinc-850 pt-4">
              <button 
                onClick={() => setTimingModal({ isOpen: false, slotId: null })} 
                className="py-3 bg-zinc-800 hover:bg-zinc-750 font-bold text-xs rounded-xl text-zinc-300 transition"
              >
                Discard
              </button>
              <button 
                onClick={handleStartCycle} 
                className="py-3 bg-gradient-to-r from-orange-550 to-amber-500 hover:from-orange-600 hover:to-amber-600 font-extrabold text-xs rounded-xl text-white transition shadow-md shadow-orange-500/10"
              >
                Confirm Run ⚡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating stack container of Custom Toast Alerts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map(t => (
          <div 
            key={t.id} 
            className={`p-4 rounded-2xl border shadow-xl flex items-start gap-3 pointer-events-auto animate-slide-in-toast ${
              t.type === 'success' 
                ? 'bg-zinc-900 border-green-500/25 text-green-400' 
                : t.type === 'warning' 
                  ? 'bg-zinc-900 border-yellow-500/20 text-yellow-400' 
                  : t.type === 'error' 
                    ? 'bg-zinc-900 border-red-500/20 text-red-450' 
                    : 'bg-zinc-900 border-zinc-800 text-indigo-400'
            }`}
          >
            <span className="text-lg">
              {t.type === 'success' ? '✅' : t.type === 'warning' ? '⚠️' : t.type === 'error' ? '❌' : 'ℹ️'}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black text-white">{t.title}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">{t.message}</p>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};

export default LaundryDashboard;