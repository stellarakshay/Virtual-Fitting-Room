import React from 'react';
import { Button } from './ui/button';
import { User, Shirt, Zap, CheckCircle } from 'lucide-react';

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

export function WelcomeScreen({ onGetStarted }: WelcomeScreenProps) {
  return (
    <div className="px-6 py-8 text-center min-h-[calc(100vh-80px)] flex flex-col justify-center">
      {/* Hero Section */}
      <div className="mb-12">
        <div className="w-24 h-24 bg-gradient-to-br from-purple-500 to-blue-500 rounded-3xl mx-auto mb-6 flex items-center justify-center shadow-lg">
          <Zap size={48} className="text-white" />
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Welcome to StyleFit
        </h1>
        
        <p className="text-lg text-gray-600 mb-8 leading-relaxed">
          Try clothes virtually before you buy them. Get accurate fit predictions using AI and your measurements.
        </p>

        {/* Feature Pills */}
        <div className="flex flex-wrap justify-center gap-3 mb-12">
          <div className="bg-purple-50 text-purple-700 px-4 py-2 rounded-full text-sm font-medium">
            Privacy-first
          </div>
          <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-sm font-medium">
            AI-powered
          </div>
          <div className="bg-green-50 text-green-700 px-4 py-2 rounded-full text-sm font-medium">
            Accurate fits
          </div>
        </div>
      </div>

      {/* How it Works */}
      <div className="mb-12">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">How it works</h2>
        <div className="space-y-6">
          <div className="flex items-center gap-4 text-left">
            <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <User size={20} className="text-purple-600" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">Create your profile</h3>
              <p className="text-sm text-gray-600">Add your measurements securely</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 text-left">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <Shirt size={20} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">Find clothes you like</h3>
              <p className="text-sm text-gray-600">Paste any clothing link</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 text-left">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <CheckCircle size={20} className="text-green-600" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">Get fit predictions</h3>
              <p className="text-sm text-gray-600">See how it looks on you</p>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Button */}
      <div className="mt-auto">
        <Button
          size="lg"
          onClick={onGetStarted}
          className="w-full py-4 text-lg font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
        >
          Get Started
        </Button>
        
        <p className="text-xs text-gray-500 mt-4">
          Takes 2-3 minutes • Your data stays private
        </p>
      </div>
    </div>
  );
}