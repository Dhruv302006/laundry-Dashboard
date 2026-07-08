import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const LaundryDashboard = () => {
  const { user, logout } = useAuth();

  // Unified State from LocalStorage (mimicking your original script3 data model)
  const [slots, setSlots] = useState(() => {
    return JSON.parse(localStorage.getItem('slots')) || [];
  });

  // Form Field Tracking States
  const [formData, setFormData] = useState({
    name: '',
    roomNo: '',
    hostel: '',
    floor: '',
    wmNo: '1',
    time: ''
  });

  // UI Active Section/Toggle Hooks
  const [activeTab, setActiveTab] = useState('book'); // 'book' | 'current' | 'booked'
  const [timingModal, setTimingModal] = useState({ isOpen: false, slotId: null });
  const [endTimeInput, setEndTimeInput] = useState('');

  // Synchronize state mutations automatically to local storage
  useEffect(() => {
    localStorage.setItem('slots', JSON.stringify(slots));
  }, [slots]);

  // Request Notification Permissions on load (from script1.js)
  useEffect(() => {
    if (Notification.permission !== 'granted' && Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  }, []);

  const triggerNotification = (title, body) => {
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  // Real-time Countdown & Expiry Engine
  useEffect(() => {
    const ticker = setInterval(() => {
      const now = Date.now();
      let stateChanged = false;

      const updatedSlots = slots.map(slot => {
        // Handle expiration countdown for booked slots awaiting verification
        if (slot.status === 'booked' && slot.expiryTime && now > slot.expiryTime) {
          stateChanged = true;
          triggerNotification('Slot Cancelled', `Your scheduled reservation at ${slot.time} expired due to inactivity.`);
          return { ...slot, status: 'cancelled' };
        }

        // Handle countdown validation termination for active cycles
        if (slot.status === 'ongoing' && slot.cycleEndTime && now > slot.cycleEndTime) {
          stateChanged = true;
          triggerNotification('Cycle Complete', `Washing Machine #${slot.wmNo} has finished its run!`);
          return { ...slot, status: 'completed' };
        }

        return slot;
      });

      if (stateChanged) {
        setSlots(updatedSlots);
      }
    }, 1000);

    return () => clearInterval(ticker);
  }, [slots]);

  // Handle Form Submission Validation Checks
  const handleCreateBooking = (e) => {
    e.preventDefault();
    const { name, roomNo, hostel, floor, wmNo, time } = formData;

    if (!name || !roomNo || !hostel || !floor || !time) {
      alert('Please populate all submission values!');
      return;
    }

    // Duplicate matching check structure (from script3.js)
    const conflict = slots.some(slot => 
      slot.status === 'booked' && 
      slot.hostel === hostel && 
      slot.floor === floor && 
      slot.wmNo === wmNo && 
      slot.time === time
    );

    if (conflict) {
      alert('This specific slot runtime allocation is already reserved.');
      return;
    }

    // Compute a 10-minute activation window fallback check (mimicking target rules)
    const expirationTimestamp = Date.now() + 10 * 60 * 1000; 

    const newSlot = {
      ...formData,
      id: Date.now(),
      status: 'booked',
      expiryTime: expirationTimestamp
    };

    setSlots([...slots, newSlot]);
    triggerNotification('Slot Reserved', `Successfully registered slot at ${time}`);
    
    // Reset form inputs
    setFormData({ name: '', roomNo: '', hostel: '', floor: '', wmNo: '1', time: '' });
    setActiveTab('booked');
  };

  // Convert booked slot into ongoing cycle structure
  const handleOpenTimingModal = (id) => {
    setTimingModal({ isOpen: true, slotId: id });
  };

  const handleStartCycle = () => {
    if (!endTimeInput) {
      alert('Please specify expected runtime minutes!');
      return;
    }

    const durationMinutes = parseInt(endTimeInput);
    if (isNaN(durationMinutes) || durationMinutes <= 0) {
      alert('Please enter a valid number of minutes.');
      return;
    }

    const cycleEndTime = Date.now() + durationMinutes * 60 * 1000;

    setSlots(slots.map(slot => {
      if (slot.id === timingModal.slotId) {
        return {
          ...slot,
          status: 'ongoing',
          duration: durationMinutes,
          cycleEndTime: cycleEndTime,
          startTimeDisplay: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          endTimeDisplay: new Date(cycleEndTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
      }
      return slot;
    }));

    setTimingModal({ isOpen: false, slotId: null });
    setEndTimeInput('');
    setActiveTab('current');
    triggerNotification('Cycle Started', 'Your washing machine countdown configuration is live.');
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

  return (
    <div className="min-h-screen bg-[#121212] text-zinc-100 flex flex-col font-sans">
      {/* Top Banner Navigation bar elements */}
      <header className="bg-zinc-900 border-b border-zinc-800 px-6 py-4 flex justify-between items-center shadow-lg">
        <div>
          <h1 className="text-xl font-extrabold text-orange-500 tracking-tight">IITH Laundry Hub</h1>
          <p className="text-xs text-zinc-400">Authenticated profile: <span className="text-zinc-200 font-semibold">{user?.name}</span></p>
        </div>
        <button onClick={logout} className="px-3.5 py-1.5 bg-red-600/10 hover:bg-red-600 text-red-400 hover:text-white font-semibold text-xs rounded-xl transition border border-red-500/10">
          Sign Out
        </button>
      </header>

      {/* Primary Workspace Sections Navigation Splitters */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1 flex flex-row md:flex-col gap-2 overflow-x-auto pb-2 md:pb-0">
          <button onClick={() => setActiveTab('book')} className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-left transition whitespace-nowrap ${activeTab === 'book' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/10' : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white'}`}>
            📝 Book New Slot
          </button>
          <button onClick={() => setActiveTab('booked')} className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-left transition whitespace-nowrap flex justify-between items-center ${activeTab === 'booked' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/10' : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white'}`}>
            <span>🕒 Queued Slots</span>
            <span className="text-xs bg-zinc-950 px-2 py-0.5 rounded-full text-zinc-300">{slots.filter(s => s.status === 'booked').length}</span>
          </button>
          <button onClick={() => setActiveTab('current')} className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-left transition whitespace-nowrap flex justify-between items-center ${activeTab === 'current' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/10' : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white'}`}>
            <span>⚡ Running Cycles</span>
            <span className="text-xs bg-zinc-950 px-2 py-0.5 rounded-full text-zinc-300">{slots.filter(s => s.status === 'ongoing').length}</span>
          </button>
        </div>

        {/* Dynamic Panels Output Context Switcher Containers */}
        <div className="md:col-span-3">
          {activeTab === 'book' && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl animate-fade-in">
              <h2 className="text-lg font-bold text-white mb-4">Input Reservation Variables</h2>
              <form onSubmit={handleCreateBooking} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-400 mb-1.5 tracking-wider">Student Parameters</label>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" placeholder="Your Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white" />
                    <input type="text" placeholder="Room Number" value={formData.roomNo} onChange={e => setFormData({...formData, roomNo: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-400 mb-1.5 tracking-wider">Hostel Block</label>
                    <input type="text" placeholder="e.g. Block-A" value={formData.hostel} onChange={e => setFormData({...formData, hostel: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-zinc-400 mb-1.5 tracking-wider">Floor Level</label>
                    <input type="number" placeholder="e.g. 3" value={formData.floor} onChange={e => setFormData({...formData, floor: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-400 mb-1.5 tracking-wider">Select Available Hardware</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => setFormData({...formData, wmNo: '1'})} className={`p-3 border rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${formData.wmNo === '1' ? 'border-orange-500 bg-orange-500/10 text-orange-400' : 'border-zinc-800 bg-zinc-950 text-zinc-400'}`}>
                      🌀 Machine #1
                    </button>
                    <button type="button" onClick={() => setFormData({...formData, wmNo: '2'})} className={`p-3 border rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${formData.wmNo === '2' ? 'border-orange-500 bg-orange-500/10 text-orange-400' : 'border-zinc-800 bg-zinc-950 text-zinc-400'}`}>
                      🌀 Machine #2
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-400 mb-1.5 tracking-wider">Target Start Hour</label>
                  <input type="text" placeholder="e.g. 15:45" value={formData.time} onChange={e => setFormData({...formData, time: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white" />
                </div>

                <button type="submit" className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 font-extrabold text-white text-sm rounded-xl transition shadow-lg shadow-orange-950/20 active:scale-[0.99]">
                  Commit System Reservation
                </button>
              </form>
            </div>
          )}

          {activeTab === 'booked' && (
            <div className="space-y-4">
              {slots.filter(s => s.status === 'booked').length === 0 ? (
                <div className="text-center py-12 bg-zinc-900 border border-zinc-800 rounded-2xl text-zinc-500 text-sm">
                  No active slot configurations queued currently.
                </div>
              ) : (
                slots.filter(s => s.status === 'booked').map(slot => (
                  <div key={slot.id} className="bg-zinc-900 border border-zinc-800 p-5 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4 relative overflow-hidden shadow-md">
                    <div className="absolute top-0 left-0 bottom-0 w-1 bg-yellow-500" />
                    <div>
                      <h4 className="font-bold text-white text-base">{slot.name} <span className="text-zinc-500 font-normal text-xs">(Room {slot.roomNo})</span></h4>
                      <p className="text-xs text-zinc-400 font-medium mt-0.5">{slot.hostel} • Floor {slot.floor}</p>
                      <div className="mt-2 flex gap-2">
                        <span className="text-[11px] font-bold tracking-wide bg-zinc-950 text-orange-400 border border-zinc-800 px-2.5 py-1 rounded-md">🌀 Machine {slot.wmNo}</span>
                        <span className="text-[11px] font-bold tracking-wide bg-zinc-950 text-zinc-300 border border-zinc-800 px-2.5 py-1 rounded-md">⏰ Target: {slot.time}</span>
                      </div>
                    </div>
                    <button onClick={() => handleOpenTimingModal(slot.id)} className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl self-start sm:self-center transition shadow-md shadow-orange-500/5">
                      Activate Run ⚡
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'current' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {slots.filter(s => s.status === 'ongoing').length === 0 ? (
                <div className="col-span-full text-center py-12 bg-zinc-900 border border-zinc-800 rounded-2xl text-zinc-500 text-sm">
                  No active mechanical wash run timers ongoing.
                </div>
              ) : (
                slots.filter(s => s.status === 'ongoing').map(slot => (
                  <div key={slot.id} className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl relative shadow-xl overflow-hidden flex flex-col justify-between min-h-[160px]">
                    <div className="absolute top-0 right-0 left-0 h-1 bg-orange-500 animate-pulse" />
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-white text-sm">{slot.name} ({slot.roomNo})</h4>
                        <p className="text-[11px] text-zinc-400">{slot.hostel} • Floor {slot.floor}</p>
                      </div>
                      <span className="bg-orange-500/10 border border-orange-500/20 text-orange-400 text-[10px] font-extrabold tracking-wider px-2 py-0.5 rounded-md uppercase">WM #{slot.wmNo}</span>
                    </div>

                    <div className="my-3 text-center">
                      <p className="text-3xl font-black text-white tracking-widest font-mono select-none drop-shadow-md">
                        {getRemainingTimeText(slot.cycleEndTime)}
                      </p>
                      <p className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase mt-0.5">Time Remaining</p>
                    </div>

                    <div className="flex justify-between items-center text-[11px] text-zinc-400 bg-zinc-950 p-2 rounded-xl border border-zinc-800">
                      <span>Start: <strong className="text-zinc-200">{slot.startTimeDisplay}</strong></span>
                      <span>Target End: <strong className="text-zinc-200">{slot.endTimeDisplay}</strong></span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </main>

      {/* Cycle Duration Activation Config Pop-up Modal */}
      {timingModal.isOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 backdrop-blur-sm z-50 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 w-full max-w-xs rounded-2xl p-5 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">Specify Operation Limit</h3>
            <p className="text-xs text-zinc-400 mb-4">Enter cycle total duration runtime configurations.</p>
            <input type="number" placeholder="Duration (in minutes e.g. 45)" value={endTimeInput} onChange={e => setEndTimeInput(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 text-white text-center mb-4" />
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setTimingModal({ isOpen: false, slotId: null })} className="py-2.5 bg-zinc-800 hover:bg-zinc-700 font-bold text-xs rounded-xl text-zinc-300 transition">
                Discard
              </button>
              <button onClick={handleStartCycle} className="py-2.5 bg-orange-500 hover:bg-orange-600 font-bold text-xs rounded-xl text-white transition shadow-md shadow-orange-500/10">
                Confirm Run ⚡
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LaundryDashboard;