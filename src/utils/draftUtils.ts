/**
 * Auto-save draft utilities for preserving user progress
 */

const DRAFT_KEY = 'stylefit_draft';
const SAVE_DELAY = 1000; // 1 second debounce

interface DraftData {
  profile?: any;
  currentStep?: string;
  lastSaved?: string;
}

let saveTimeout: NodeJS.Timeout | null = null;

export const saveDraft = (data: DraftData) => {
  // Debounce saves to avoid excessive localStorage writes
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  
  saveTimeout = setTimeout(() => {
    try {
      const draftData = {
        ...data,
        lastSaved: new Date().toISOString()
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draftData));
    } catch (error) {
      console.error('Failed to save draft:', error);
    }
  }, SAVE_DELAY);
};

export const loadDraft = (): DraftData | null => {
  try {
    const stored = localStorage.getItem(DRAFT_KEY);
    if (!stored) return null;
    
    const data = JSON.parse(stored);
    
    // Check if draft is older than 7 days
    if (data.lastSaved) {
      const lastSaved = new Date(data.lastSaved);
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      
      if (lastSaved < weekAgo) {
        clearDraft();
        return null;
      }
    }
    
    return data;
  } catch (error) {
    console.error('Failed to load draft:', error);
    return null;
  }
};

export const clearDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
    if (saveTimeout) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
    }
  } catch (error) {
    console.error('Failed to clear draft:', error);
  }
};

export const hasDraft = (): boolean => {
  return loadDraft() !== null;
};

export const getDraftAge = (): string | null => {
  const draft = loadDraft();
  if (!draft?.lastSaved) return null;
  
  const lastSaved = new Date(draft.lastSaved);
  const now = new Date();
  const diffMs = now.getTime() - lastSaved.getTime();
  
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins} minutes ago`;
  if (diffHours < 24) return `${diffHours} hours ago`;
  return `${diffDays} days ago`;
};