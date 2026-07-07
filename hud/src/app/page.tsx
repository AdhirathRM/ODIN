use client;

import { useState, useEffect } from 'react';
import Image from 'next/image';

function Page() {
  const [cpuUsage, setcpuUsage] = useState(50);
  const [ramUsage, setRamUsage] = useState(75);
  const [networkUsage, setNetworkUsage] = useState(25);

  useEffect(() => {
    const interval = setInterval(() => {
      setcpuUsage(Math.floor(Math.random() * 100));
      setRamUsage(Math.floor(Math.random() * 100));
      setNetworkUsage(Math.floor(Math.random() * 100));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col h-screen w-screen bg-black">
      <div className="flex flex-row justify-between items-center p-4">
        <div className="flex flex-col gap-2">
          <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
            <h2 className="text-lg font-bold text-white">System Status</h2>
            <div className="flex flex-row gap-4">
              <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                <h3 className="text-lg font-bold text-white">CPU</h3>
                <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                  <div className="bg-red-600 h-4 rounded-lg" style={{ width: `${cpuUsage}%` }}></div>
                </div>
              </div>
              <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                <h3 className="text-lg font-bold text-white">RAM</h3>
                <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38.0.5)]">
                  <div className="bg-red-600 h-4 rounded-lg" style={{ width: `${ramUsage}%` }}></div>
                </div>
              </div>
              <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                <h3 className="text-lg font-bold text-white">Network</h3>
                <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                  <div className="bg-red-600 h-4 rounded-lg" style={{ width: `${networkUsage}%` }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
            <h2 className="text-lg font-bold text-white">Weather/Activity</h2>
            <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
              <p className="text-lg font-bold text-white">Weather: Sunny</p>
              <p className="text-lg font-bold text-white">Activity: Idle</p>
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-row justify-between items-center p-4">
        <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
          <h2 className="text-lg font-bold text-white">Terminal Output</h2>
          <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)]">
            <p className="text-lg font-bold text-white">System Log:</p>
            <p className="text-lg font-bold text-white">2023-02-20 14:30:00 - System Booted</p>
            <p className="text-lg font-bold text-white">2023-02-20 14:30:01 - System Online</p>
          </div>
        </div>
        <div className="bg-red-600 p-2 rounded-lg shadow-[0_0_15px_rgba(220,38,38,0.5)] animate-pulse">
          <h2 className="text-lg font-bold text-white">Core Reactor</h2>
        </div>
      </div>
    </div>
  );
}

export default Page;
