import React, { useState, useEffect } from 'react';
import { ProfileSetup } from './components/ProfileSetup';
import { ClothingInput } from './components/ClothingInput';
import { FitResults } from './components/FitResults';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Navigation } from './components/Navigation';
import { LoadingScreen } from './components/LoadingScreen';
import { checkUserProfile } from './utils/profileUtils';
import { AppScreen } from './utils/constants';
import { HomeScreen } from './components/HomeScreen';
import { Toaster } from './components/ui/sonner';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('welcome');
  const [userProfile, setUserProfile] = useState(null);
  const [clothingData, setClothingData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    const result = await checkUserProfile();
    if (result) {
      setUserProfile(result.profile);
      setCurrentScreen(result.screen as AppScreen);
    }
    setIsLoading(false);
  };

  const handleProfileComplete = (profile) => {
    setUserProfile(profile);
    setCurrentScreen('home');
  };

  const handleClothingSelected = (clothing) => {
    setClothingData(clothing);
    setCurrentScreen('tryon');
  };

  const goBack = () => {
    if (currentScreen === 'profile') {
      setCurrentScreen(userProfile ? 'home' : 'welcome');
    } else if (currentScreen === 'clothing') {
      setCurrentScreen('home');
    } else if (currentScreen === 'tryon') {
      setCurrentScreen('clothing');
    } else if (currentScreen === 'home') {
      setCurrentScreen('welcome');
    }
  };

  const canGoBack = currentScreen !== 'welcome';

  if (isLoading) {
    return <LoadingScreen />;
  }

  const renderScreen = () => {
    switch (currentScreen) {
      case 'welcome':
        return <WelcomeScreen onGetStarted={() => setCurrentScreen('profile')} />;
      case 'home':
        return (
          <HomeScreen
            userProfile={userProfile}
            onAddClothing={() => setCurrentScreen('clothing')}
            onViewProfile={() => setCurrentScreen('profile')}
            isMobile={true}
          />
        );
      case 'profile':
        return (
          <ProfileSetup 
            userProfile={userProfile}
            onProfileComplete={handleProfileComplete}
            isMobile={true}
          />
        );
      case 'clothing':
        return (
          <ClothingInput 
            onClothingSelected={handleClothingSelected}
            isMobile={true}
          />
        );
      case 'tryon':
        return (
          <FitResults 
            userProfile={userProfile}
            clothingData={clothingData}
            isMobile={true}
            onNavigateHome={() => setCurrentScreen('home')}
            onAddNewClothing={() => setCurrentScreen('clothing')}
          />
        );
      default:
        return <WelcomeScreen onGetStarted={() => setCurrentScreen('profile')} />;
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Navigation
        canGoBack={canGoBack}
        onGoBack={goBack}
        userProfile={userProfile}
        clothingData={clothingData}
        currentScreen={currentScreen}
      />

      <main className="pb-safe">
        {renderScreen()}
      </main>
      
      <Toaster richColors />
    </div>
  );
}