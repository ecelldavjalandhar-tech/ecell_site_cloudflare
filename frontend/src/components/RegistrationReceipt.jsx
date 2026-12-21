import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, Printer, Download, Sparkles, Calendar, MapPin, User, Building, QrCode } from 'lucide-react';

export default function RegistrationReceipt({ data, onReset }) {
  useEffect(() => {
    // Fire confetti celebration on mount
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch {
      // safe ignore if canvas-confetti is not loaded
    }
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn">
      {/* Success Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-2 shadow-glass">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900">
          Registration Confirmed!
        </h2>
        <p className="text-sm text-slate-500">
          Your seat has been reserved. Please save your registration pass below.
        </p>
      </div>

      {/* Printable Digital Event Pass */}
      <div id="printable-pass" className="relative rounded-3xl p-6 sm:p-8 border border-slate-200 overflow-hidden bg-white text-slate-900 shadow-[0_18px_50px_rgba(15,23,42,0.12)]">
        {/* Glow corner accents */}
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-blue-100 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-cyan-100 rounded-full blur-2xl pointer-events-none" />

        {/* Pass Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-accent p-0.5">
              <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center font-display font-bold text-blue-600">
                E
              </div>
            </div>
            <div>
              <h4 className="font-display font-bold text-base tracking-wider text-slate-900">E-CELL DAV</h4>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Official Entry Pass</p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-blue-600 uppercase font-bold tracking-widest block">Pass ID</span>
            <span className="font-mono text-sm sm:text-base font-extrabold text-slate-900 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
              {data.reg_code}
            </span>
          </div>
        </div>

        {/* Event Title */}
        <div className="py-6 border-b border-slate-200">
          <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Event Details</span>
          <h3 className="font-display font-black text-xl sm:text-2xl text-slate-900 mt-1">
            {data.event_title || 'E-Cell Flagship Event'}
          </h3>
          <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-blue-600" />
            <span>DAV College, Jalandhar (Punjab)</span>
          </p>
        </div>

        {/* Delegate Details Grid */}
        <div className="py-6 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs border-b border-slate-200">
          <div>
            <span className="text-slate-500 block uppercase font-medium text-[10px]">Participant</span>
            <span className="text-slate-900 font-semibold text-sm break-words block mt-0.5">{data.full_name || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-medium text-[10px]">Email</span>
            <span className="text-slate-900 font-semibold text-xs break-all block mt-0.5">{data.email || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-medium text-[10px]">Phone</span>
            <span className="text-slate-900 font-semibold text-xs break-words block mt-0.5">{data.phone || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-medium text-[10px]">Institution</span>
            <span className="text-slate-900 font-semibold text-xs break-words block mt-0.5">{data.college || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-medium text-[10px]">Course / Year</span>
            <span className="text-slate-900 font-semibold text-xs break-words block mt-0.5">
              {data.course || '-'}{data.semester_year ? ` (${data.semester_year})` : ''}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase font-medium text-[10px]">Date Issued</span>
            <span className="text-slate-900 font-semibold text-xs truncate block mt-0.5">
              {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Pass Footer / Verification */}
        <div className="pt-6 flex items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-semibold text-slate-900 text-[11px]">Instructions for Participant:</p>
            <ul className="text-[10px] text-slate-500 list-disc list-inside space-y-0.5">
              <li>Carry a digital or physical copy of this pass to the venue.</li>
              <li>Report at the registration desk 15 minutes before time.</li>
            </ul>
          </div>
          <div className="w-14 h-14 rounded-lg bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0">
            <QrCode className="w-full h-full text-slate-900" />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={handlePrint}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent hover:opacity-90 font-semibold text-white text-sm flex items-center justify-center gap-2 shadow-electric-glow transition-all"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save Pass (PDF)</span>
        </button>
        {onReset && (
          <button
            onClick={onReset}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-text-muted hover:text-white font-medium text-sm transition-colors"
          >
            Register Another Person
          </button>
        )}
      </div>
    </div>
  );
}
