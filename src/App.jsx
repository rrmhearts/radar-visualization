import React, { useState, useEffect, useRef, useCallback } from 'react';

const ANTENNA_TYPES = {
  ISOTROPIC: 'Isotropic',
  PARABOLIC: 'Parabolic Reflector',
  PHASED_ARRAY: 'Phased Array',
  YAGI: 'Yagi-Uda (Approximation)'
};

const RadarSimulator = () => {
  const canvasRef = useRef(null);
  
  // Simulation State
  const [antennaType, setAntennaType] = useState(ANTENNA_TYPES.PARABOLIC);
  const [aperture, setAperture] = useState(5); // Size multiplier
  const [elements, setElements] = useState(8); // For phased array
  const [scanAngle, setScanAngle] = useState(0); // Azimuth steering angle
  const [isSweeping, setIsSweeping] = useState(false);

  // Core Math function to calculate gain at a specific azimuth and elevation
  // Normalized to return a value between 0 and 1
  const calculateGain = useCallback((azimuthDeg, elevationDeg = 0) => {
    // Convert to radians for math
    const theta = (azimuthDeg * Math.PI) / 180;
    const thetaScan = (scanAngle * Math.PI) / 180;
    const el = (elevationDeg * Math.PI) / 180;

    // Base elevation attenuation (simulating a horizontal slice mostly)
    const elFactor = Math.cos(el);

    if (antennaType === ANTENNA_TYPES.ISOTROPIC) {
      return 1.0 * elFactor;
    } 
    
    else if (antennaType === ANTENNA_TYPES.PARABOLIC) {
      // Sinc function approximation for aperture antenna
      const x = aperture * Math.PI * Math.sin(theta - thetaScan);
      if (Math.abs(x) < 0.001) return 1.0 * elFactor; // Peak of main lobe
      const gain = Math.abs(Math.sin(x) / x);
      // Add slight noise/sidelobe floor
      return Math.max(gain, 0.02) * elFactor;
    } 
    
    else if (antennaType === ANTENNA_TYPES.PHASED_ARRAY) {
      // Array factor calculation
      const d = 0.5; // Element spacing in wavelengths (standard lambda/2)
      // Electronic phase shift required to steer to scanAngle
      const phaseShift = -2 * Math.PI * d * Math.sin(thetaScan); 
      
      const psi = 2 * Math.PI * d * Math.sin(theta) + phaseShift;
      if (Math.abs(psi) < 0.001) return 1.0 * elFactor;
      
      const arrayFactor = Math.abs(Math.sin((elements * psi) / 2) / (elements * Math.sin(psi / 2)));
      return arrayFactor * elFactor;
    }

    else if (antennaType === ANTENNA_TYPES.YAGI) {
       // Simplified directional end-fire pattern
       const dir = Math.cos(theta - thetaScan);
       return dir > 0 ? Math.pow(dir, aperture) * elFactor : 0;
    }

    return 0;
  }, [antennaType, aperture, elements, scanAngle]);

  // Drawing the Canvas
  const drawRadar = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const cx = width / 2;
    const cy = height / 2;
    const maxRadius = Math.min(cx, cy) - 20;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw Grid (Polar)
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75, 1.0].forEach(ring => {
      ctx.beginPath();
      ctx.arc(cx, cy, maxRadius * ring, 0, 2 * Math.PI);
      ctx.stroke();
    });

    // Draw Angle Lines
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let angle = 0; angle < 360; angle += 45) {
      const rad = (angle * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(rad) * maxRadius, cy + Math.sin(rad) * maxRadius);
      ctx.stroke();
      
      // Labels
      const labelRadius = maxRadius + 10;
      ctx.fillText(`${angle}°`, cx + Math.cos(rad) * labelRadius, cy + Math.sin(rad) * labelRadius);
    }

    // Draw Radiation Pattern Lobe
    ctx.beginPath();
    ctx.strokeStyle = '#3b82f6'; // Blue
    ctx.fillStyle = 'rgba(59, 130, 246, 0.3)';
    ctx.lineWidth = 2;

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

    // Draw Scan Indicator (Gimbal / Electronic Bore sight)
    if (antennaType !== ANTENNA_TYPES.ISOTROPIC) {
      const scanRad = (scanAngle * Math.PI) / 180;
      ctx.beginPath();
      ctx.strokeStyle = '#ef4444'; // Red
      ctx.setLineDash([5, 5]);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(scanRad) * maxRadius, cy + Math.sin(scanRad) * maxRadius);
      ctx.stroke();
      ctx.setLineDash([]);
    }

  }, [calculateGain, scanAngle, antennaType]);

  // Handle Sweeping Animation
  useEffect(() => {
    let animationFrameId;
    
    const renderLoop = () => {
      if (isSweeping) {
        setScanAngle(prev => (prev + 1) % 360);
      }
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    renderLoop();
    return () => cancelAnimationFrame(animationFrameId);
  }, [isSweeping]);

  // Redraw when parameters change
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

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-blue-400">Radar Antenna Simulator</h1>
          <p className="text-slate-400 mt-2">Interactive learning tool for radiation patterns and beam steering.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Controls Panel */}
          <div className="bg-slate-800 p-6 rounded-lg shadow-lg space-y-6">
            <h2 className="text-xl font-semibold border-b border-slate-700 pb-2">Controls</h2>
            
            {/* Antenna Type Selection */}
            <div>
              <label className="block text-sm font-medium mb-2 text-slate-300">Antenna Type</label>
              <select 
                className="w-full bg-slate-700 border border-slate-600 rounded p-2 text-white"
                value={antennaType}
                onChange={(e) => setAntennaType(e.target.value)}
              >
                {Object.values(ANTENNA_TYPES).map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            {/* Sweep Toggle */}
            <div className="flex items-center space-x-4">
              <button 
                onClick={() => setIsSweeping(!isSweeping)}
                className={`px-4 py-2 rounded font-semibold transition-colors ${
                  isSweeping ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-blue-500 hover:bg-blue-600 text-white'
                }`}
              >
                {isSweeping ? 'Stop Sweep' : 'Start Sweep'}
              </button>
            </div>

            {/* Azimuth / Gimbal Slider */}
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-sm font-medium text-slate-300">Beam Steering (Azimuth)</label>
                <span className="text-sm text-blue-400">{scanAngle}°</span>
              </div>
              <input 
                type="range" min="0" max="359" 
                value={scanAngle} 
                onChange={(e) => { setScanAngle(Number(e.target.value)); setIsSweeping(false); }}
                className="w-full"
              />
              <p className="text-xs text-slate-400 mt-1">
                {antennaType === ANTENNA_TYPES.PHASED_ARRAY ? 'Electronic phase shifting' : 'Mechanical gimbal rotation'}
              </p>
            </div>

            {/* Parameter: Aperture */}
            {(antennaType === ANTENNA_TYPES.PARABOLIC || antennaType === ANTENNA_TYPES.YAGI) && (
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-sm font-medium text-slate-300">Aperture Size / Directivity</label>
                  <span className="text-sm text-blue-400">{aperture}</span>
                </div>
                <input 
                  type="range" min="1" max="15" step="0.5"
                  value={aperture} 
                  onChange={(e) => setAperture(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            {/* Parameter: Array Elements */}
            {antennaType === ANTENNA_TYPES.PHASED_ARRAY && (
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-sm font-medium text-slate-300">Number of Elements (N)</label>
                  <span className="text-sm text-blue-400">{elements}</span>
                </div>
                <input 
                  type="range" min="2" max="32" step="1"
                  value={elements} 
                  onChange={(e) => setElements(Number(e.target.value))}
                  className="w-full"
                />
                <p className="text-xs text-slate-400 mt-1">More elements create a narrower main beam and more sidelobes.</p>
              </div>
            )}

            <div className="pt-4 border-t border-slate-700">
              <button 
                onClick={handleDownloadCSV}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-2 px-4 rounded border border-slate-500 transition-colors"
              >
                Download CSV Pattern
              </button>
            </div>
          </div>

          {/* Visualization Canvas */}
          <div className="lg:col-span-2 bg-slate-800 p-6 rounded-lg shadow-lg flex flex-col items-center justify-center">
            <div className="relative">
              <canvas 
                ref={canvasRef} 
                width={600} 
                height={600} 
                className="bg-slate-900 rounded-full shadow-inner border border-slate-700 max-w-full h-auto"
              />
              {/* Overlay Crosshairs */}
              <div className="absolute top-1/2 left-0 w-full h-[1px] bg-slate-700/50 pointer-events-none"></div>
              <div className="absolute left-1/2 top-0 w-[1px] h-full bg-slate-700/50 pointer-events-none"></div>
            </div>
            
            {/* Info Panel under the canvas */}
            <div className="mt-6 w-full p-4 bg-slate-900 rounded border border-slate-700">
              <h3 className="text-lg font-semibold text-blue-300 mb-2">{antennaType} Info</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {antennaType === ANTENNA_TYPES.ISOTROPIC && "The Isotropic radiator is a theoretical point source of electromagnetic waves that radiates the same intensity of radiation in all directions. It has no lobes and a constant gain of 1."}
                {antennaType === ANTENNA_TYPES.PARABOLIC && "A parabolic reflector creates a highly directional 'pencil beam'. Notice the large main lobe and smaller sidelobes. As you increase the aperture size, the main beam becomes narrower (higher resolution). The sweep represents physical gimbals moving the dish."}
                {antennaType === ANTENNA_TYPES.PHASED_ARRAY && "Phased arrays steer the beam electronically by shifting the phase of the signal emitted by individual stationary elements. As you increase element count (N), the beam narrows. When sweeping, no physical movement occurs; only the phase calculations change."}
                {antennaType === ANTENNA_TYPES.YAGI && "Commonly used for TV antennas and VHF/UHF radar, the Yagi-Uda features an end-fire pattern. It has a primary forward lobe and minimal backlobes, achieved through parasitic directors and reflectors."}
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default RadarSimulator;