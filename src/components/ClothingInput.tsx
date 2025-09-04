import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { Link, Search, Package, AlertCircle, CheckCircle, ExternalLink, Info } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { EDGE_BASE, fetchWithTimeout, getAuthHeaders } from '../utils/apiUtils';
import { SkeletonCard } from './SkeletonCard';
import { debounce } from '../utils/debounce';
import { toast } from 'sonner@2.0.3';

interface ClothingInputProps {
  onClothingSelected: (clothing: any) => void;
  isMobile?: boolean;
}

export function ClothingInput({ onClothingSelected, isMobile = false }: ClothingInputProps) {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [scrapedData, setScrapedData] = useState(null);
  const [error, setError] = useState('');
  const [urlValid, setUrlValid] = useState<boolean | null>(null);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualMeasurements, setManualMeasurements] = useState({
    chest: '',
    length: ''
  });

  const handleScrapeClothing = async () => {
    if (!url.trim()) {
      toast.error('Please enter a valid URL');
      return;
    }

    if (urlValid === false) {
      toast.error('Please enter a URL from a supported retailer');
      return;
    }

    setIsLoading(true);
    setShowSkeleton(true);
    setError('');
    toast.loading('Analyzing clothing item...', { id: 'scraping' });
    
    try {
      const response = await fetchWithTimeout(`${EDGE_BASE}/scrape-clothing`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = getErrorMessage(errorData);
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      const data = await response.json();
      
      if (data.success) {
        if (data.data?.supported) {
          // Product found with measurements
          setScrapedData(data.data);
          toast.success('Clothing item found! ✨', { id: 'scraping' });
          console.log('Successfully scraped with measurements:', data.data.name);
        } else {
          // Product found but no measurements - show manual input
          setScrapedData(data.data);
          setShowManualInput(true);
          toast.success('Item found! Add measurements to continue.', { id: 'scraping' });
          console.log('Product found but needs manual measurements:', data.data.name);
        }
      } else {
        // Handle API error response
        const errorMessage = getErrorMessage(data);
        setError(errorMessage);
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Error scraping clothing:', error);
      const errorMessage = error.message || 'Failed to scrape clothing data. Please check the URL and try again.';
      setError(errorMessage);
      toast.error(errorMessage, { id: 'scraping' });
    } finally {
      setIsLoading(false);
      setShowSkeleton(false);
    }
  };

  const handleSelectClothing = () => {
    if (scrapedData) {
      toast.success('Moving to virtual try-on!');
      onClothingSelected(scrapedData);
    }
  };

  const handleManualMeasurementsSave = () => {
    const chestValue = parseFloat(manualMeasurements.chest);
    const lengthValue = parseFloat(manualMeasurements.length);

    if (!manualMeasurements.chest || !manualMeasurements.length || isNaN(chestValue) || isNaN(lengthValue)) {
      toast.error('Please enter valid chest and length measurements');
      return;
    }

    // Validate measurement ranges (chest: 70-140cm, length: 50-100cm)
    if (chestValue < 30 || chestValue > 70 || lengthValue < 40 || lengthValue > 100) {
      toast.error('Please check your measurements - values seem unusual');
      return;
    }

    // Create basic size chart with manual measurements
    const sizeChart = {
      'M': {
        chest: chestValue,
        length: lengthValue
      }
    };

    const updatedData = {
      ...scrapedData,
      sizeChart,
      supported: true,
      manualMeasurements: true
    };

    setScrapedData(updatedData);
    setShowManualInput(false);
    toast.success('Measurements added! Ready for try-on.');
  };

  const getErrorMessage = (data: any) => {
    switch (data?.error) {
      case 'fetch_failed':
        return 'We couldn\'t reach the site. Try again in a moment.';
      case 'scrape_error':
        return 'Error parsing the product page. Please try a different URL.';
      default:
        return data?.message || 'Failed to analyze the product. Please check the URL and try again.';
    }
  };

  // Handle URL input changes with validation
  const handleUrlChange = (value: string) => {
    setUrl(value);
    setScrapedData(null); // Clear previous results
    setShowManualInput(false); // Clear manual input state
    setError(''); // Clear errors
    debouncedValidateUrl(value);
  };

  const supportedSites = [
    'Amazon', 'eBay', 'ASOS', 'H&M', 'Zara', 'Uniqlo', 'Target', 'Walmart', 'Nike', 'Adidas'
  ];

  // URL validation function
  const validateUrl = useCallback((inputUrl: string) => {
    if (!inputUrl.trim()) {
      setUrlValid(null);
      return;
    }

    try {
      const parsedUrl = new URL(inputUrl);
      const domain = parsedUrl.hostname.toLowerCase();
      
      const supportedDomains = [
        'amazon.com', 'amazon.co.uk', 'amazon.de', 'amazon.fr',
        'ebay.com', 'asos.com', 'hm.com', 'zara.com', 'uniqlo.com',
        'target.com', 'walmart.com', 'nike.com', 'adidas.com'
      ];
      
      const isSupported = supportedDomains.some(supportedDomain => 
        domain.includes(supportedDomain)
      );
      
      setUrlValid(isSupported);
      
      if (isSupported) {
        setError('');
      } else {
        setError(`This site isn't supported yet. Try one of: ${supportedSites.slice(0, 3).join(', ')}`);
      }
    } catch {
      setUrlValid(false);
      setError('Please enter a valid URL');
    }
  }, []);

  // Debounced URL validation
  const debouncedValidateUrl = useCallback(debounce(validateUrl, 500), [validateUrl]);

  // Mobile layout
  if (isMobile) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex flex-col px-6 py-6">
        {/* Header */}
        <div className="text-center mb-8">
          <Package size={64} className="mx-auto mb-4 text-purple-600" />
          <h2 className="text-2xl font-bold mb-2">Add Clothing</h2>
          <p className="text-gray-600 text-base">Paste a link to any clothing item</p>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-6">
          {/* URL Input */}
          <div className="space-y-4">
            <div className="space-y-3">
              <Label htmlFor="clothing-url">Clothing Item URL</Label>
              <div className="space-y-3">
                <div className="relative">
                  <Input
                    id="clothing-url"
                    value={url}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    placeholder="https://www.amazon.com/product..."
                    className={`text-base py-3 pr-10 ${
                      urlValid === true ? 'border-green-500 focus:border-green-500' :
                      urlValid === false ? 'border-red-500 focus:border-red-500' : ''
                    }`}
                  />
                  {/* URL validation indicator */}
                  {url && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {urlValid === true && (
                        <CheckCircle size={16} className="text-green-500" />
                      )}
                      {urlValid === false && (
                        <AlertCircle size={16} className="text-red-500" />
                      )}
                    </div>
                  )}
                </div>
                <Button 
                  onClick={handleScrapeClothing}
                  disabled={isLoading || !url.trim()}
                  className="w-full py-3"
                  size="lg"
                >
                  {isLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Search size={16} className="mr-2" />
                      Analyze Item
                    </>
                  )}
                </Button>
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle size={16} />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </div>

          {/* Supported Sites */}
          <div className="space-y-3">
            <Label>Supported Sites</Label>
            <div className="flex flex-wrap gap-2">
              {supportedSites.map((site) => (
                <Badge key={site} variant="secondary">
                  {site}
                </Badge>
              ))}
            </div>
          </div>

          {/* Skeleton Loading */}
          {showSkeleton && (
            <SkeletonCard type="clothing" />
          )}

          {/* Scraped Data Display */}
          {scrapedData && !showSkeleton && (
            <Card className={showManualInput ? "border-yellow-200 bg-yellow-50" : "border-green-200 bg-green-50"}>
              <CardContent className="p-4 space-y-4">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    {showManualInput ? (
                      <Info size={20} className="text-yellow-600" />
                    ) : (
                      <CheckCircle size={20} className="text-green-600" />
                    )}
                    <h3 className="font-semibold text-lg">
                      {showManualInput ? 'Measurements Needed' : 'Item Found!'}
                    </h3>
                  </div>
                  {showManualInput && (
                    <p className="text-sm text-yellow-700 mb-4">
                      We found the item but couldn't extract measurements. Add them manually to continue.
                    </p>
                  )}
                </div>
                
                {/* Product Image */}
                {scrapedData.images && scrapedData.images.length > 0 && (
                  <div className="flex justify-center">
                    <img
                      src={scrapedData.images[0]}
                      alt="Product image"
                      className="w-32 h-40 object-cover rounded border"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        // Hide image if it fails to load
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {/* Product Details */}
                <div className="space-y-3 text-center">
                  <div>
                    <p className="font-medium text-lg">{scrapedData.name || 'Product Name'}</p>
                  </div>
                  
                  <div>
                    <p className="text-xl font-semibold text-green-600">
                      {scrapedData.price || 'Price not available'}
                    </p>
                  </div>
                  
                  <div className="flex justify-center gap-2 flex-wrap">
                    {scrapedData.brand && (
                      <Badge variant="secondary">{scrapedData.brand}</Badge>
                    )}
                    {scrapedData.retailer && (
                      <Badge variant="outline">{scrapedData.retailer}</Badge>
                    )}
                    {scrapedData.category && (
                      <Badge variant="outline">{scrapedData.category}</Badge>
                    )}
                  </div>

                  {scrapedData.material && (
                    <div>
                      <p className="text-sm text-gray-600">{scrapedData.material}</p>
                    </div>
                  )}

                  {/* Link to original product */}
                  <div>
                    <a 
                      href={url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                    >
                      View original <ExternalLink size={12} />
                    </a>
                  </div>
                </div>

                {showManualInput ? (
                  <div className="space-y-4 p-4 bg-white rounded-lg border">
                    <h4 className="font-medium text-center mb-3">Add Key Measurements</h4>
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <Label htmlFor="chest">Chest Width (flat, cm)</Label>
                        <Input
                          id="chest"
                          type="number"
                          value={manualMeasurements.chest}
                          onChange={(e) => setManualMeasurements(prev => ({...prev, chest: e.target.value}))}
                          placeholder="e.g. 52"
                          className="text-base"
                        />
                      </div>
                      <div>
                        <Label htmlFor="length">Body Length (cm)</Label>
                        <Input
                          id="length"
                          type="number"
                          value={manualMeasurements.length}
                          onChange={(e) => setManualMeasurements(prev => ({...prev, length: e.target.value}))}
                          placeholder="e.g. 70"
                          className="text-base"
                        />
                      </div>
                    </div>
                    <Button 
                      onClick={handleManualMeasurementsSave}
                      className="w-full"
                      disabled={!manualMeasurements.chest || !manualMeasurements.length}
                    >
                      Save & Continue
                    </Button>
                  </div>
                ) : (
                  <Button 
                    onClick={handleSelectClothing}
                    className="w-full py-3"
                    size="lg"
                  >
                    Try On This Item
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* How it works */}
          {!scrapedData && !isLoading && (
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="p-4 space-y-3">
                <div className="text-center">
                  <Link size={32} className="mx-auto mb-3 text-blue-600" />
                  <h3 className="font-semibold mb-2">How it works</h3>
                </div>
                <div className="space-y-2 text-sm">
                  <p>1. Copy URL from any supported site</p>
                  <p>2. Paste it above and tap "Analyze"</p>
                  <p>3. We'll extract product details</p>
                  <p>4. See how it fits your body!</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    );
  }

  // Desktop layout (unchanged for now)
  return (
    <div className="space-y-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package size={20} />
          Add Clothing Item
        </CardTitle>
        <CardDescription>
          Paste a link to any clothing item to see how it would fit
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* URL Input */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="clothing-url">Clothing Item URL</Label>
            <div className="flex gap-2">
              <Input
                id="clothing-url"
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://www.amazon.com/product-name..."
                className="flex-1"
              />
              <Button 
                onClick={handleScrapeClothing}
                disabled={isLoading || !url.trim()}
              >
                {isLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                ) : (
                  <Search size={16} />
                )}
                {isLoading ? 'Analyzing...' : 'Analyze'}
              </Button>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle size={16} />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        {/* Supported Sites */}
        <div className="space-y-2">
          <Label>Supported Sites</Label>
          <div className="flex flex-wrap gap-2">
            {supportedSites.map((site) => (
              <Badge key={site} variant="secondary">
                {site}
              </Badge>
            ))}
          </div>
          <p className="text-sm text-gray-600">
            More sites are being added regularly. Can't find your site? Let us know!
          </p>
        </div>

        {/* Scraped Data Display */}
        {scrapedData && (
          <Card className="border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="text-lg">Clothing Item Found</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Product Image */}
                {scrapedData.images && scrapedData.images.length > 0 && (
                  <div className="space-y-2">
                    <Label>Product Images</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {scrapedData.images.slice(0, 4).map((image, index) => (
                        <img
                          key={index}
                          src={image}
                          alt={`Product image ${index + 1}`}
                          className="w-full h-24 object-cover rounded border"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Product Details */}
                <div className="space-y-3">
                  <div>
                    <Label>Product Name</Label>
                    <p className="font-medium">{scrapedData.name || 'Product Name'}</p>
                  </div>
                  
                  <div>
                    <Label>Price</Label>
                    <p className="text-lg font-semibold text-green-600">
                      {scrapedData.price || 'Price not available'}
                    </p>
                  </div>
                  
                  <div>
                    <Label>Brand</Label>
                    <p>{scrapedData.brand || 'Brand not specified'}</p>
                  </div>
                  
                  <div>
                    <Label>Category</Label>
                    <p>{scrapedData.category || 'Clothing'}</p>
                  </div>
                </div>
              </div>

              {/* Size Chart */}
              {scrapedData.sizeChart && (
                <div className="space-y-2">
                  <Label>Available Sizes & Measurements</Label>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse border">
                      <thead>
                        <tr className="bg-gray-100">
                          <th className="border p-2 text-left">Size</th>
                          <th className="border p-2 text-left">Chest</th>
                          <th className="border p-2 text-left">Length</th>
                          <th className="border p-2 text-left">Shoulder</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(scrapedData.sizeChart).map(([size, measurements]: [string, any]) => (
                          <tr key={size}>
                            <td className="border p-2 font-medium">{size}</td>
                            <td className="border p-2">{measurements.chest || '-'}</td>
                            <td className="border p-2">{measurements.length || '-'}</td>
                            <td className="border p-2">{measurements.shoulder || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Description */}
              {scrapedData.description && (
                <div className="space-y-2">
                  <Label>Description</Label>
                  <p className="text-sm text-gray-700 bg-white p-3 rounded border">
                    {scrapedData.description}
                  </p>
                </div>
              )}

              <Button 
                onClick={handleSelectClothing}
                className="w-full"
                size="lg"
              >
                Try On This Item
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Demo/Example Section */}
        {!scrapedData && !isLoading && (
          <Card className="border-blue-200 bg-blue-50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Link size={16} />
                How it works
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ol className="list-decimal list-inside space-y-2 text-sm">
                <li>Copy the URL of any clothing item from supported sites</li>
                <li>Paste the URL above and click "Analyze"</li>
                <li>Our system will extract product details and measurements</li>
                <li>We'll show you how it fits based on your profile</li>
              </ol>
              <p className="text-sm text-blue-700">
                Try pasting a link from Amazon, ASOS, or any other supported retailer!
              </p>
            </CardContent>
          </Card>
        )}
      </CardContent>
    </div>
  );
}