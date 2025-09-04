import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Plus, History, Heart, User, Settings, Clock, ShoppingBag, Trash2, Star } from 'lucide-react';
import { toast } from 'sonner@2.0.3';

interface HomeScreenProps {
  userProfile: any;
  onAddClothing: () => void;
  onViewProfile: () => void;
  isMobile?: boolean;
  initialTab?: 'recent' | 'favorites';
}

interface ClothingHistoryItem {
  id: string;
  name: string;
  brand: string;
  image?: string;
  fitScore?: number;
  analyzedAt: string;
  favorite: boolean;
}

export function HomeScreen({ userProfile, onAddClothing, onViewProfile, isMobile = false, initialTab = 'recent' }: HomeScreenProps) {
  const [historyItems, setHistoryItems] = useState<ClothingHistoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<'recent' | 'favorites'>(initialTab);

  // Load clothing history from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('stylefit_history');
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory);
        setHistoryItems(parsed);
      } catch (error) {
        console.error('Failed to parse history:', error);
      }
    }
  }, []);

  const toggleFavorite = (itemId: string) => {
    const updatedItems = historyItems.map(item =>
      item.id === itemId ? { ...item, favorite: !item.favorite } : item
    );
    setHistoryItems(updatedItems);
    localStorage.setItem('stylefit_history', JSON.stringify(updatedItems));
    toast.success('Updated favorites');
  };

  const removeFromHistory = (itemId: string) => {
    const updatedItems = historyItems.filter(item => item.id !== itemId);
    setHistoryItems(updatedItems);
    localStorage.setItem('stylefit_history', JSON.stringify(updatedItems));
    toast.success('Removed from history');
  };

  const getFilteredItems = () => {
    if (activeTab === 'favorites') {
      return historyItems.filter(item => item.favorite);
    }
    return historyItems.sort((a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime());
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffHours < 24) {
      return `${Math.floor(diffHours)}h ago`;
    } else if (diffDays < 7) {
      return `${Math.floor(diffDays)}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const getFitScoreColor = (score?: number) => {
    if (!score) return 'text-gray-400';
    if (score >= 85) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    return 'text-orange-600';
  };

  const filteredItems = getFilteredItems();

  if (isMobile) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex flex-col px-6 py-6">
        {/* Welcome Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-blue-600 rounded-full mx-auto mb-4 flex items-center justify-center">
            <ShoppingBag size={24} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold mb-2">
            Welcome back, {userProfile?.name || 'User'}!
          </h1>
          <p className="text-gray-600 text-base">
            Ready to find your perfect fit?
          </p>
        </div>

        {/* Quick Actions */}
        <div className="mb-8">
          <div className="grid grid-cols-2 gap-4">
            <Button
              onClick={onAddClothing}
              className="h-16 flex flex-col gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
            >
              <Plus size={24} />
              <span>Add Item</span>
            </Button>
            
            <Button
              onClick={onViewProfile}
              variant="outline"
              className="h-16 flex flex-col gap-2"
            >
              <User size={24} />
              <span>Profile</span>
            </Button>
          </div>
        </div>

        {/* History Section */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold">Your Items</h2>
            {historyItems.length > 0 && (
              <div className="flex bg-gray-100 rounded-lg p-1">
                <Button
                  size="sm"
                  variant={activeTab === 'recent' ? 'default' : 'ghost'}
                  onClick={() => setActiveTab('recent')}
                  className="px-3 py-1 text-sm"
                >
                  <Clock size={14} className="mr-1" />
                  Recent
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'favorites' ? 'default' : 'ghost'}
                  onClick={() => setActiveTab('favorites')}
                  className="px-3 py-1 text-sm"
                >
                  <Heart size={14} className="mr-1" />
                  Favorites
                </Button>
              </div>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                {activeTab === 'favorites' ? (
                  <>
                    <Heart size={48} className="mx-auto mb-4 text-gray-400" />
                    <h3 className="font-semibold mb-2">No favorites yet</h3>
                    <p className="text-gray-600 text-sm mb-4">
                      Heart items you love to save them here
                    </p>
                  </>
                ) : (
                  <>
                    <History size={48} className="mx-auto mb-4 text-gray-400" />
                    <h3 className="font-semibold mb-2">No items yet</h3>
                    <p className="text-gray-600 text-sm mb-4">
                      Try on your first clothing item to get started
                    </p>
                  </>
                )}
                <Button onClick={onAddClothing}>
                  <Plus size={16} className="mr-2" />
                  Add Your First Item
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((item) => (
                <Card key={item.id} className="relative">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      {/* Item Image */}
                      <div className="w-16 h-20 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ShoppingBag size={20} className="text-gray-400" />
                          </div>
                        )}
                      </div>

                      {/* Item Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h3 className="font-medium truncate">{item.name}</h3>
                            <p className="text-sm text-gray-600">{item.brand}</p>
                            
                            <div className="flex items-center gap-2 mt-2">
                              {item.fitScore && (
                                <Badge variant="outline" className="text-xs">
                                  <span className={getFitScoreColor(item.fitScore)}>
                                    {item.fitScore}% fit
                                  </span>
                                </Badge>
                              )}
                              <span className="text-xs text-gray-500">
                                {formatDate(item.analyzedAt)}
                              </span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-2 ml-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleFavorite(item.id)}
                              className="h-8 w-8 p-0"
                            >
                              <Heart
                                size={16}
                                className={item.favorite ? 'fill-red-500 text-red-500' : 'text-gray-400'}
                              />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => removeFromHistory(item.id)}
                              className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
                            >
                              <Trash2 size={16} />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Profile Summary Card */}
        {userProfile && (
          <Card className="mt-6 bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Profile Status</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={userProfile.photos?.front ? 'default' : 'outline'} className="text-xs">
                      {userProfile.photos?.front ? 'Photos Added' : 'No Photos'}
                    </Badge>
                    <Badge variant="default" className="text-xs">
                      Measurements ✓
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onViewProfile}
                  className="border-purple-300 text-purple-700 hover:bg-purple-100"
                >
                  <Settings size={16} className="mr-1" />
                  Edit
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Desktop content would go here - keeping it simple for now */}
      <div className="text-center py-20">
        <h1 className="text-3xl font-bold mb-4">Welcome to StyleFit</h1>
        <p className="text-gray-600 mb-8">Your personal virtual fitting room</p>
        <Button onClick={onAddClothing} size="lg">
          <Plus size={20} className="mr-2" />
          Add Clothing Item
        </Button>
      </div>
    </div>
  );
}