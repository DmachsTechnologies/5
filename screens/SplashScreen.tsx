
import React from 'react';

const SplashScreen: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-blue-900 text-white p-6 text-center">
      <div className="w-32 h-32 mb-6 relative">
        <div className="absolute inset-0 bg-blue-400 rounded-full animate-ping opacity-25"></div>
        <div className="relative z-10 w-full h-full flex items-center justify-center bg-white rounded-3xl shadow-2xl p-4">
           {/* Exact recreation of the provided maritime logo */}
           <svg className="w-full h-full text-blue-800" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Outer Wheel Handles */}
              <g stroke="currentColor" strokeWidth="12" strokeLinecap="round">
                <line x1="100" y1="20" x2="100" y2="180" />
                <line x1="20" y1="100" x2="180" y2="100" />
                <line x1="43.4" y1="43.4" x2="156.6" y2="156.6" />
                <line x1="43.4" y1="156.6" x2="156.6" y2="43.4" />
              </g>
              
              {/* Wheel Rings */}
              <circle cx="100" cy="100" r="60" stroke="currentColor" strokeWidth="10" fill="white" />
              <circle cx="100" cy="100" r="45" stroke="currentColor" strokeWidth="8" />
              
              {/* Internal Spoke Connectors */}
              <g stroke="currentColor" strokeWidth="8">
                <line x1="100" y1="40" x2="100" y2="55" />
                <line x1="100" y1="145" x2="100" y2="160" />
                <line x1="40" y1="100" x2="55" y2="100" />
                <line x1="145" y1="100" x2="160" y2="100" />
              </g>

              {/* Anchor Design */}
              <g transform="translate(100, 100) scale(0.7) translate(-100, -100)">
                <circle cx="100" cy="65" r="8" stroke="currentColor" strokeWidth="6" fill="none" />
                <line x1="100" y1="73" x2="100" y2="140" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
                <line x1="80" y1="85" x2="120" y2="85" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
                <path d="M60 115 Q100 165 140 115" stroke="currentColor" strokeWidth="8" fill="none" strokeLinecap="round" />
                <path d="M56 110 L64 120 M144 110 L136 120" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
              </g>
           </svg>
        </div>
      </div>
      <h1 className="text-4xl font-bold tracking-tighter mb-2">NavEd</h1>
      <p className="text-blue-100 text-sm italic opacity-80">
        "Now everybody can turn their marine dream into reality"
      </p>
      <div className="mt-12 flex space-x-2">
        <div className="w-2 h-2 bg-blue-300 rounded-full animate-bounce"></div>
        <div className="w-2 h-2 bg-blue-300 rounded-full animate-bounce delay-100"></div>
        <div className="w-2 h-2 bg-blue-300 rounded-full animate-bounce delay-200"></div>
      </div>
    </div>
  );
};

export default SplashScreen;
