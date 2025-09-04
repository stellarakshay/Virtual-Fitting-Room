import { projectId, publicAnonKey } from './supabase/info';

export async function checkUserProfile() {
  try {
    // First check localStorage for on-device storage
    const localProfile = localStorage.getItem('stylefit_profile');
    if (localProfile) {
      try {
        const profile = JSON.parse(localProfile);
        return {
          profile,
          screen: profile.isComplete ? 'home' : 'profile'
        };
      } catch (parseError) {
        console.warn('Failed to parse local profile:', parseError);
        localStorage.removeItem('stylefit_profile');
      }
    }

    // Fallback to server-side profile
    const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-b22094b6/profile`, {
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });
    
    if (response.ok) {
      const profile = await response.json();
      return {
        profile,
        screen: profile.isComplete ? 'home' : 'profile'
      };
    }
  } catch (error) {
    console.log('No existing profile found');
  }
  
  return null;
}