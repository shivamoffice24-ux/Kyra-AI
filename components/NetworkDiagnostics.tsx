
import React, { useState, useEffect, useCallback } from 'react';

type TestState = 'idle' | 'pinging' | 'downloading' | 'uploading' | 'finished';

const TEST_FILE_URL = 'https://sabnzbd.org/tests/internetspeed/10MB.bin';
const TEST_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

interface NetworkDiagnosticsProps {
  startTest?: boolean;
  onTestComplete?: () => void;
}

const NetworkDiagnostics: React.FC<NetworkDiagnosticsProps> = ({ startTest, onTestComplete }) => {
  const [testState, setTestState] = useState<TestState>('idle');
  const [ping, setPing] = useState(0);
  const [downloadSpeed, setDownloadSpeed] = useState(0);
  const [uploadSpeed, setUploadSpeed] = useState(0);
  const [liveSpeed, setLiveSpeed] = useState(0);

  const resetState = () => {
    setTestState('idle');
    setPing(0);
    setDownloadSpeed(0);
    setUploadSpeed(0);
    setLiveSpeed(0);
  };

  const runPingTest = async (): Promise<number> => {
    const startTime = Date.now();
    // Fetch with no-cache to ensure a fresh request for timing
    await fetch(window.location.origin, { method: 'HEAD', cache: 'no-cache', mode: 'no-cors' });
    return Date.now() - startTime;
  };

  const runDownloadTest = async (): Promise<number> => {
    const startTime = Date.now();
    const response = await fetch(TEST_FILE_URL, { cache: 'no-store' });
    const reader = response.body!.getReader();
    let receivedLength = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      receivedLength += value.length;
      
      const elapsedTime = (Date.now() - startTime) / 1000;
      if (elapsedTime > 0) {
        const speedMbps = (receivedLength * 8) / (elapsedTime * 1000 * 1000);
        setLiveSpeed(speedMbps);
      }
    }

    const duration = (Date.now() - startTime) / 1000;
    return (TEST_FILE_SIZE_BYTES * 8) / (duration * 1000 * 1000);
  };
  
  const runUploadTest = async (): Promise<number> => {
      // Client-side upload tests are unreliable without a dedicated server endpoint.
      // This is a placeholder to complete the UI flow.
      await new Promise(res => setTimeout(res, 500));
      return 0; // Returning 0 to indicate not measured
  }

  const handleStartTest = useCallback(async () => {
    if (testState !== 'idle' && testState !== 'finished') return;
    resetState();

    setTestState('pinging');
    const latency = await runPingTest();
    setPing(latency);

    setTestState('downloading');
    const finalDownloadSpeed = await runDownloadTest();
    setDownloadSpeed(finalDownloadSpeed);
    setLiveSpeed(0);

    setTestState('uploading');
    const finalUploadSpeed = await runUploadTest();
    setUploadSpeed(finalUploadSpeed);

    setTestState('finished');
    if (onTestComplete) onTestComplete();
  }, [testState, onTestComplete]);

  useEffect(() => {
    if (startTest) {
      handleStartTest();
    }
  }, [startTest, handleStartTest]);
  
  const getSpeedRotation = (speed: number) => {
    // Map speed (0-100 Mbps) to a 180-degree rotation
    const maxSpeed = 100;
    const clampedSpeed = Math.min(speed, maxSpeed);
    return (clampedSpeed / maxSpeed) * 180 - 90;
  };

  const renderResultCard = (title: string, value: string, icon: string) => (
    <div className="bg-white/5 rounded-2xl p-6 border border-white/10 flex-1 text-center">
      <i className={`fa-solid ${icon} text-emerald-400 text-2xl mb-3`}></i>
      <h4 className="text-sm font-black text-white/40 uppercase tracking-widest">{title}</h4>
      <p className="text-4xl font-black text-white mt-2">{value}</p>
    </div>
  );

  return (
    <div className="flex flex-col items-center justify-center h-full animate-in fade-in duration-500">
      <div className="w-full max-w-2xl">
        <div className="relative aspect-video flex items-end justify-center mb-8">
            <div className="absolute inset-0 flex items-center justify-center">
                {/* Gauge */}
                <div className="relative w-full max-w-md" style={{ transform: 'translateY(25%)' }}>
                    <svg viewBox="0 0 100 50" className="w-full">
                        <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" strokeLinecap="round" />
                    </svg>
                    {/* Needle */}
                    <div 
                        className="absolute bottom-1/2 left-1/2 w-1/2 h-1 bg-emerald-400 transition-transform duration-300 origin-left rounded-r-full"
                        style={{ transform: `rotate(${getSpeedRotation(liveSpeed)}deg)` }}
                    ></div>
                     <div className="absolute bottom-1/2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white/10 border-2 border-white/20 rounded-full"></div>
                </div>
            </div>

            <div className="z-10 text-center">
                <span className="text-sm font-black text-white/40 uppercase tracking-widest">
                    {testState === 'downloading' ? 'Download' : testState === 'uploading' ? 'Upload' : 'Speed'}
                </span>
                <p className="text-7xl font-black text-white tracking-tighter tabular-nums">
                    {liveSpeed > 0 ? liveSpeed.toFixed(1) : '0.0'}
                </p>
                <span className="text-xl font-bold text-white/60">Mbps</span>
            </div>
        </div>

        {testState !== 'finished' ? (
            <div className="flex justify-center">
                <button 
                    onClick={handleStartTest}
                    disabled={testState !== 'idle'}
                    className="px-12 py-5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-lg shadow-emerald-900/30 active:scale-95 disabled:opacity-50 hover:from-emerald-500"
                >
                    {testState === 'idle' ? (
                        <><i className="fa-solid fa-rocket"></i> Begin Test</>
                    ) : (
                        <><i className="fa-solid fa-spinner animate-spin"></i> {testState}...</>
                    )}
                </button>
            </div>
        ) : (
             <div className="animate-in fade-in duration-700">
                <div className="flex flex-col md:flex-row gap-4 mb-6">
                    {renderResultCard('Ping', `${ping} ms`, 'fa-satellite-dish')}
                    {renderResultCard('Download', downloadSpeed.toFixed(2), 'fa-angles-down')}
                    {renderResultCard('Upload', uploadSpeed > 0 ? uploadSpeed.toFixed(2) : 'N/A', 'fa-angles-up')}
                </div>
                 <div className="flex justify-center">
                    <button onClick={handleStartTest} className="px-8 py-3 bg-white/10 text-white/60 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-white/20 transition-colors">
                        Test Again
                    </button>
                 </div>
             </div>
        )}
      </div>
    </div>
  );
};

export default NetworkDiagnostics;
