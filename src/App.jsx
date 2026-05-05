import React, { useState, useEffect, useRef, useCallback } from 'react';

const ANTENNA_TYPES = {
  ISOTROPIC: 'Isotropic',
  DIPOLE: 'Half-Wave Dipole',
  HORN: 'Horn Antenna',
  PARABOLIC: 'Parabolic Reflector',
  PHASED_ARRAY: 'Phased Array',
  YAGI: 'Yagi-Uda'
};

const RadarSimulator = () => {
  const canvasRef = useRef(null);
  
  // Simulation State
  const [antennaType, setAntennaType] = useState(ANTENNA_TYPES.PARABOLIC);
  const [aperture, setAperture] = useState(6);
  const [elements, setElements] = useState(8);
  const [scanAngle, setScanAngle] = useState(0);
  const [isSweeping, setIsSweeping] = useState(false);

  // Core Math function to calculate gain at a specific azimuth and elevation
  // Normalized to return a value between 0 and 1
  const calculateGain = useCallback((azimuthDeg, elevationDeg = 0) => {
    const theta = (azimuthDeg * Math.PI) / 180;
    const thetaScan = (scanAngle * Math.PI) / 180;
    const el = (elevationDeg * Math.PI) / 180;
    const elFactor = Math.cos(el);

    if (antennaType === ANTENNA_TYPES.ISOTROPIC) return 1.0 * elFactor;
    
    if (antennaType === ANTENNA_TYPES.DIPOLE) {
      const thetaNorm = theta - thetaScan;
      const sinTheta = Math.sin(thetaNorm);
      if (Math.abs(sinTheta) < 0.001) return 0; 
      const gain = Math.abs(Math.cos((Math.PI / 2) * Math.cos(thetaNorm)) / sinTheta);
      return gain * elFactor;
    }

    if (antennaType === ANTENNA_TYPES.HORN) {
      const thetaNorm = theta - thetaScan;
      const angle = Math.atan2(Math.sin(thetaNorm), Math.cos(thetaNorm));
      const beamwidth = 1 / (aperture * 0.4); 
      const gain = Math.exp(-Math.pow(angle, 2) / (2 * Math.pow(beamwidth, 2)));
      return Math.max(gain, 0.01) * elFactor; 
    }

    if (antennaType === ANTENNA_TYPES.PARABOLIC) {
      const x = aperture * Math.PI * Math.sin(theta - thetaScan);
      if (Math.abs(x) < 0.001) return 1.0 * elFactor;
      const gain = Math.abs(Math.sin(x) / x);
      return Math.max(gain, 0.01) * elFactor;
    } 
    
    if (antennaType === ANTENNA_TYPES.PHASED_ARRAY) {
      // Array factor calculation
      const d = 0.5; // Element spacing in wavelengths (standard lambda/2)
      // Electronic phase shift required to steer to scanAngle      const phaseShift = -2 * Math.PI * d * Math.sin(thetaScan); 
      const psi = 2 * Math.PI * d * Math.sin(theta) + phaseShift;
      if (Math.abs(psi) < 0.001) return 1.0 * elFactor;
      const arrayFactor = Math.abs(Math.sin((elements * psi) / 2) / (elements * Math.sin(psi / 2)));
      return arrayFactor * elFactor;
    }

    if (antennaType === ANTENNA_TYPES.YAGI) {
       // Simplified directional end-fire pattern
       const dir = Math.cos(theta - thetaScan);
       return dir > 0 ? Math.pow(dir, aperture) * elFactor : 0.03 * elFactor;
    }
    return 0;
  }, [antennaType, aperture, elements, scanAngle]);

  // Drawing the Canvas
  const drawRadar = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Read the fixed internal resolution (1000x1000)
    const width = canvas.width;
    const height = canvas.height;
    const ctx = canvas.getContext('2d');
    
    const cx = width / 2;
    const cy = height / 2;
    const maxRadius = Math.min(cx, cy) - 60; // Padding from edge

    // Clear and draw background
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#020617'; // slate-950
    ctx.fillRect(0, 0, width, height);

    // Grid Rings
    ctx.strokeStyle = '#1e293b'; // slate-800
    ctx.lineWidth = 2;
    [0.25, 0.5, 0.75, 1.0].forEach(ring => {
      ctx.beginPath();
      ctx.arc(cx, cy, maxRadius * ring, 0, 2 * Math.PI);
      ctx.stroke();
    });

    // Crosshairs and Angle Lines
    ctx.strokeStyle = '#334155'; // slate-700
    ctx.fillStyle = '#64748b'; // slate-500
    ctx.font = '20px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    for (let angle = 0; angle < 360; angle += 30) {
      const rad = (angle * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(rad) * maxRadius, cy + Math.sin(rad) * maxRadius);
      ctx.stroke();
      
      const labelRadius = maxRadius + 35;
      ctx.fillText(`${angle}°`, cx + Math.cos(rad) * labelRadius, cy + Math.sin(rad) * labelRadius);
    }

    // Radiation Lobe Plotting
    ctx.beginPath();
    ctx.strokeStyle = '#0ea5e9'; // sky-500
    ctx.fillStyle = 'rgba(14, 165, 233, 0.15)'; // transparent sky
    ctx.lineWidth = 4;

    for (let deg = 0; deg <= 360; deg++) {
      const rad = (deg * Math.PI) / 180;
      const gain = calculateGain(deg, 0); // 2D slice at 0 elevation
      const r = gain * maxRadius;
      const x = cx + r * Math.cos(rad);
      const y = cy + r * Math.sin(rad);

      if (deg === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Boresight / Scan Indicator
    if (antennaType !== ANTENNA_TYPES.ISOTROPIC) {
      const scanRad = (scanAngle * Math.PI) / 180;
      ctx.beginPath();
      ctx.strokeStyle = '#10b981'; // emerald-500
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(scanRad) * maxRadius, cy + Math.sin(scanRad) * maxRadius);
      ctx.stroke();
      ctx.setLineDash([]);

      // Glow effect at the tip of the boresight
      ctx.beginPath();
      ctx.arc(cx + Math.cos(scanRad) * maxRadius, cy + Math.sin(scanRad) * maxRadius, 6, 0, 2*Math.PI);
      ctx.fillStyle = '#10b981';
      ctx.fill();
    }

  }, [calculateGain, scanAngle, antennaType]);

  // Handle Sweeping Animation
  useEffect(() => {
    let animationFrameId;
    const renderLoop = () => {
      if (isSweeping) setScanAngle(prev => (prev + 1) % 360);
      animationFrameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();
    return () => cancelAnimationFrame(animationFrameId);
  }, [isSweeping]);

  // Re-render canvas when parameters change
  useEffect(() => {
    drawRadar();
  }, [drawRadar, scanAngle]); // Include scanAngle so it redraws during sweep

  // CSV Export Function
  const handleDownloadCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,Azimuth(deg),Elevation(deg),Normalized Gain\n";

    // Generate a grid of points (Azimuth 0-359, Elevation -90 to 90)
    for (let el = -90; el <= 90; el += 5) {
      for (let az = 0; az < 360; az += 5) {
        const gain = calculateGain(az, el);
        csvContent += `${az},${el},${gain.toFixed(4)}\n`;
      }
    }
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${antennaType.replace(/\s+/g, '_').toLowerCase()}_pattern.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getAntennaDescription = () => {
    switch(antennaType) {
      case ANTENNA_TYPES.ISOTROPIC: return "A theoretical point source that radiates energy equally in all directions. Gain is constant at 1.0.";
      case ANTENNA_TYPES.DIPOLE: return "Produces a classic 'figure-eight' pattern in the azimuth plane. It has two main lobes and zero radiation directly off the ends of the wire.";
      case ANTENNA_TYPES.HORN: return "Commonly used as a feed horn for larger dishes. Flares out to create a highly directive beam with minimal sidelobe interference.";
      case ANTENNA_TYPES.PARABOLIC: return "Uses a dish to focus energy. Generates a sharp 'pencil beam' but naturally produces sidelobes. Increasing aperture narrows the main beam.";
      case ANTENNA_TYPES.PHASED_ARRAY: return "Steers the beam electronically using interference patterns from multiple elements (N). Beam width and sidelobes change rapidly as N adjusts.";
      case ANTENNA_TYPES.YAGI: return "A directional antenna using reflectors and directors to create a single primary forward lobe.";
      default: return "";
    }
  };

  return (
    <div className="flex flex-row h-screen w-full bg-slate-950 text-slate-200 font-sans overflow-hidden">
      
      {/* LEFT PANEL: Controls & Description */}
      <div className="w-96 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col z-10 h-full overflow-y-auto">
        
        {/* Header */}
        <div className="p-6 pb-4 border-b border-slate-800/50">
          <h1 className="text-2xl font-bold text-sky-400 tracking-tight">Radar Visualizer</h1>
          <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider font-semibold">Antenna Patterns & Physics</p>
        </div>

        {/* Controls Body */}
        <div className="p-6 flex-1 flex flex-col gap-8">
          
          <section className="space-y-6">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest">Configuration</h2>
            
            {/* Dropdown */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">Antenna Type</label>
              <select 
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-sky-500 outline-none transition-shadow"
                value={antennaType}
                onChange={(e) => setAntennaType(e.target.value)}
              >
                {Object.values(ANTENNA_TYPES).map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            {/* Sweep Control */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-slate-300">Beam Azimuth</label>
                <span className="text-sm font-mono text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded">{scanAngle}°</span>
              </div>
              <input 
                type="range" min="0" max="359" 
                value={scanAngle} 
                onChange={(e) => { setScanAngle(Number(e.target.value)); setIsSweeping(false); }}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <div className="pt-2">
                <button 
                  onClick={() => setIsSweeping(!isSweeping)}
                  className={`w-full py-2 rounded-lg text-sm font-bold transition-all ${
                    isSweeping 
                      ? 'bg-slate-800 text-rose-400 hover:bg-slate-700 border border-rose-500/30' 
                      : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-lg shadow-emerald-900/20'
                  }`}
                >
                  {isSweeping ? 'Pause Rotation' : 'Start Auto-Sweep'}
                </button>
              </div>
            </div>

            {/* Dynamic Parameter: Aperture */}
            {(antennaType === ANTENNA_TYPES.PARABOLIC || antennaType === ANTENNA_TYPES.YAGI || antennaType === ANTENNA_TYPES.HORN) && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-slate-300">Aperture Size / Gain</label>
                  <span className="text-sm font-mono text-sky-400 bg-sky-400/10 px-2 py-0.5 rounded">{aperture}</span>
                </div>
                <input 
                  type="range" min="1" max="15" step="0.5"
                  value={aperture} 
                  onChange={(e) => setAperture(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-500"
                />
              </div>
            )}

            {/* Dynamic Parameter: Elements */}
            {antennaType === ANTENNA_TYPES.PHASED_ARRAY && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-slate-300">Array Elements (N)</label>
                  <span className="text-sm font-mono text-sky-400 bg-sky-400/10 px-2 py-0.5 rounded">{elements}</span>
                </div>
                <input 
                  type="range" min="2" max="32" step="1"
                  value={elements} 
                  onChange={(e) => setElements(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-500"
                />
              </div>
            )}
          </section>

          <hr className="border-slate-800" />

          {/* Theory / Description */}
          <section>
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-3">Antenna Theory</h2>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/50 shadow-inner">
              <h3 className="text-base font-semibold text-sky-300 mb-2">{antennaType}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {getAntennaDescription()}
              </p>
            </div>
          </section>

          {/* Export Button - Adjusted to be an inline, right-aligned utility button */}
          <div className="mt-auto pt-4 flex justify-start">
            <button 
              onClick={handleDownloadCSV}
              className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold py-2 px-4 rounded-lg transition-colors border border-slate-700"
              title="Download CSV pattern data"
            >
              <svg className="w-4 h-4 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
              Export Data
            </button>
          </div>

        </div>
      </div>

      {/* RIGHT PANEL: Canvas Animation Container */}
      <div 
        className="flex-1 flex items-center justify-center bg-slate-950 p-8 min-w-0" 
        style={{ backgroundImage: 'radial-gradient(circle at center, #0f172a 0%, #020617 100%)' }}
      >
        {/* The canvas has a fixed internal resolution (1000x1000). 
          CSS handles scaling it down to fit the container while maintaining a perfect square.
        */}
        <canvas 
          ref={canvasRef} 
          width={1000} 
          height={1000} 
          className="w-full max-w-[850px] aspect-square object-contain drop-shadow-[0_0_15px_rgba(14,165,233,0.2)]"
        />
      </div>

    </div>
  );
};

export default RadarSimulator;