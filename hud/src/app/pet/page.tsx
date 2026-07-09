"use client";

import { useEffect } from 'react';
import OdinCore from '../OdinCore';

export default function Pet() {
  
  useEffect(() => {
    document.documentElement.style.setProperty('background', 'transparent', 'important');
    document.body.style.setProperty('background', 'transparent', 'important');
    document.body.style.overflow = 'hidden';

    const style = document.createElement('style');
    style.innerHTML = `
      #nextjs-portal, [data-nextjs-toast-wrapper], nextjs-portal, div[style*="position: fixed"][style*="bottom"] {
        display: none !important;
        pointer-events: none !important;
        opacity: 0 !important;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.documentElement.style.removeProperty('background');
      document.body.style.removeProperty('background');
      document.body.style.overflow = '';
      style.remove();
    };
  }, []);

  return (
    <main className="w-screen h-screen flex items-center justify-center bg-transparent overflow-hidden">
      <div className="w-full h-full flex items-center justify-center pointer-events-none">
         {/* Passing isPet={true} to let Three.js know to skip particle rendering */}
         <OdinCore 
           isListening={false} 
           isProcessing={false} 
           onClick={() => {}} 
           isPet={true}
         />
      </div>
    </main>
  );
}