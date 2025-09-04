import React from 'react';
import { Button } from './ui/button';
import { ArrowLeft, Sparkles } from 'lucide-react';

interface NavigationProps {
  canGoBack: boolean;
  onGoBack: () => void;
  userProfile: any;
  clothingData: any;
  currentScreen: string;
}

export function Navigation({ canGoBack, onGoBack, userProfile, clothingData, currentScreen }: NavigationProps) {
  return (
    <nav className="sticky top-0 bg-white/95 backdrop-blur border-b border-gray-100 px-4 py-3 z-50">
      <div className="flex items-center justify-between">
        {/* Back Button */}
        {canGoBack && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onGoBack}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <ArrowLeft size={20} />
          </Button>
        )}
        
        {/* App Title */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-blue-600 rounded-lg flex items-center justify-center">
            <Sparkles size={16} className="text-white" />
          </div>
          <h1 className="font-semibold">StyleFit</h1>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center gap-1 text-xs">
          <div className="flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${
              userProfile?.isComplete ? 'bg-green-500' : 
              currentScreen === 'profile' || currentScreen === 'welcome' ? 'bg-purple-600' : 'bg-gray-200'
            }`} />
            <span className={`hidden sm:inline ${
              currentScreen === 'profile' || currentScreen === 'welcome' ? 'text-purple-600' : 'text-gray-400'
            }`}>Profile</span>
          </div>
          <div className="flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${
              clothingData ? 'bg-green-500' : 
              currentScreen === 'clothing' ? 'bg-purple-600' : 'bg-gray-200'
            }`} />
            <span className={`hidden sm:inline ${
              currentScreen === 'clothing' ? 'text-purple-600' : 'text-gray-400'
            }`}>Item</span>
          </div>
          <div className="flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${
              currentScreen === 'tryon' ? 'bg-purple-600' : 'bg-gray-200'
            }`} />
            <span className={`hidden sm:inline ${
              currentScreen === 'tryon' ? 'text-purple-600' : 'text-gray-400'
            }`}>Try-On</span>
          </div>
        </div>
      </div>
    </nav>
  );
}