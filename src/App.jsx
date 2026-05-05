import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css'; 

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
  const [spacing, setSpacing] = useState(0.5); // Spacing 'd' in wavelengths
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
      // Element spacing in wavelengths (standard lambda/2)
      const d = spacing; 
      // Electronic phase shift required to steer to scanAngle
      const phaseShift = -2 * Math.PI * d * Math.sin(thetaScan); 
      const psi = 2 * Math.PI * d * Math.sin(theta) + phaseShift;
      if (Math.abs(psi) < 0.001) return 1.0 * elFactor;
      const arrayFactor = Math.abs(Math.sin((elements * psi) / 2) / (elements * Math.sin(psi / 2)));
      return arrayFactor * elFactor;
    }

    if (antennaType === ANTENNA_TYPES.YAGI) {
       const dir = Math.cos(theta - thetaScan);
       return dir > 0 ? Math.pow(dir, aperture) * elFactor : 0.03 * elFactor;
    }
    return 0;
  }, [antennaType, aperture, elements, spacing, scanAngle]);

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
    ctx.font = '20px ui-monospace, SFMono-Regular, monospace';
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
      case ANTENNA_TYPES.ISOTROPIC: return "A theoretical point source radiating equally in all directions.";
      case ANTENNA_TYPES.DIPOLE: return "Produces a classic 'figure-eight' pattern in the azimuth plane. It has two main lobes and zero radiation directly off the ends of the wire.";
      case ANTENNA_TYPES.HORN: return "Highly directive beam with minimal sidelobe interference.";
      case ANTENNA_TYPES.PARABOLIC: return "Uses a dish to focus energy. Generates a sharp main beam with natural sidelobes. Increasing aperture narrows the main beam.";
      case ANTENNA_TYPES.PHASED_ARRAY: return "Steers the beam electronically using interference patterns from multiple elements (N). Beam width and sidelobes change rapidly as N adjusts. Watch out for grating lobes when d > 0.5λ!";
      case ANTENNA_TYPES.YAGI: return "A directional antenna using reflectors to create a single primary forward lobe.";
      default: return "";
    }
  };

  const getAntennaEquation = () => {
    switch(antennaType) {
      case ANTENNA_TYPES.ISOTROPIC: return "G(θ) = 1";
      case ANTENNA_TYPES.DIPOLE: return "G(θ) = | cos(π/2 cos θ) / sin θ |";
      case ANTENNA_TYPES.HORN: return "G(θ) ≈ exp(-θ² / 2σ²)";
      case ANTENNA_TYPES.PARABOLIC: return "G(θ) ≈ | sin(π·a·sin θ) / (π·a·sin θ) |";
      case ANTENNA_TYPES.PHASED_ARRAY: return "AF = | sin(N·ψ/2) / (N·sin(ψ/2)) |";
      case ANTENNA_TYPES.YAGI: return "G(θ) ≈ cosᵃ(θ)";
      default: return "";
    }
  };

  return (
    <div className="radar-app">
      {/* LEFT PANEL: Controls & Description */}
      <div className="sidebar">
        <div className="sidebar-header">
          <h1>Radar Visualizer</h1>
          <p>Antenna Patterns & Physics</p>
        </div>

        <div className="sidebar-content">
          <section className="control-group">
            <h2>Configuration</h2>
            
            <div className="input-row">
              <label>Antenna Type</label>
              <select value={antennaType} onChange={(e) => setAntennaType(e.target.value)}>
                {Object.values(ANTENNA_TYPES).map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div className="input-row">
              <div className="label-flex">
                <label>Beam Azimuth</label>
                <span className="badge badge-emerald">{scanAngle}°</span>
              </div>
              <input 
                type="range" min="0" max="359" 
                value={scanAngle} 
                onChange={(e) => { setScanAngle(Number(e.target.value)); setIsSweeping(false); }}
                className="slider slider-emerald"
              />
              <button 
                onClick={() => setIsSweeping(!isSweeping)}
                className={`btn ${isSweeping ? 'btn-danger' : 'btn-success'}`}
              >
                {isSweeping ? 'Pause Rotation' : 'Start Auto-Sweep'}
              </button>
            </div>

            {(antennaType === ANTENNA_TYPES.PARABOLIC || antennaType === ANTENNA_TYPES.YAGI || antennaType === ANTENNA_TYPES.HORN) && (
              <div className="input-row">
                <div className="label-flex">
                  <label>Aperture Size / Gain</label>
                  <span className="badge badge-sky">{aperture}</span>
                </div>
                <input 
                  type="range" min="1" max="15" step="0.5"
                  value={aperture} 
                  onChange={(e) => setAperture(Number(e.target.value))}
                  className="slider slider-sky"
                />
              </div>
            )}

            {antennaType === ANTENNA_TYPES.PHASED_ARRAY && (
              <>
                <div className="input-row">
                  <div className="label-flex">
                    <label>Array Elements (N)</label>
                    <span className="badge badge-sky">{elements}</span>
                  </div>
                  <input 
                    type="range" min="2" max="32" step="1"
                    value={elements} 
                    onChange={(e) => setElements(Number(e.target.value))}
                    className="slider slider-sky"
                  />
                </div>
                <div className="input-row">
                  <div className="label-flex">
                    <label>Element Spacing (d)</label>
                    <span className="badge badge-sky">{spacing.toFixed(2)}λ</span>
                  </div>
                  <input 
                    type="range" min="0.1" max="2.0" step="0.05"
                    value={spacing} 
                    onChange={(e) => setSpacing(Number(e.target.value))}
                    className="slider slider-sky"
                  />
                </div>
              </>
            )}
          </section>

          <hr className="divider" />

          <section className="theory-section">
            <h2>Antenna Theory</h2>
            <div className="theory-card">
              <h3>{antennaType}</h3>
              <p>{getAntennaDescription()}</p>
              <div className="equation-box">
                <code>{getAntennaEquation()}</code>
              </div>
            </div>
          </section>

          <div className="export-container">
            <button className="btn-export" onClick={handleDownloadCSV} title="Download CSV pattern data">
              <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
              </svg>
              Export Data
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Canvas Animation Container */}
      <div className="canvas-container">
        <canvas 
          ref={canvasRef} 
          width={1000} 
          height={1000} 
        />
      </div>
    </div>
  );
};

export default RadarSimulator;