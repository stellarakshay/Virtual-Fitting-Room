// Web scraping module with structured metadata and retailer adapters
import { GarmentInfo, GarmentMeasurements } from './types';

export interface ScrapingResult {
  success: boolean;
  data?: GarmentInfo;
  error?: string;
  confidence: 'low' | 'medium' | 'high';
}

export interface RetailerAdapter {
  name: string;
  domains: string[];
  scrape(url: string, html: string): Promise<ScrapingResult>;
}

export class GarmentScraper {
  private adapters: Map<string, RetailerAdapter> = new Map();

  constructor() {
    this.registerDefaultAdapters();
  }

  /**
   * Register a retailer adapter
   */
  registerAdapter(adapter: RetailerAdapter): void {
    for (const domain of adapter.domains) {
      this.adapters.set(domain.toLowerCase(), adapter);
    }
  }

  /**
   * Get adapter for a given URL
   */
  private getAdapter(url: string): RetailerAdapter | null {
    try {
      const domain = new URL(url).hostname.toLowerCase();
      const baseDomain = domain.replace(/^www\./, '');
      
      return this.adapters.get(domain) || this.adapters.get(baseDomain) || null;
    } catch {
      return null;
    }
  }

  /**
   * Scrape garment data from URL
   */
  async scrape(url: string): Promise<ScrapingResult> {
    try {
      // Get appropriate adapter
      const adapter = this.getAdapter(url);
      
      // Fetch page content (in production, this would be server-side)
      const html = await this.fetchPageContent(url);
      
      if (adapter) {
        // Use specific adapter
        return await adapter.scrape(url, html);
      } else {
        // Fall back to generic scraping
        return await this.genericScrape(url, html);
      }
    } catch (error) {
      return {
        success: false,
        error: `Failed to scrape URL: ${error.message}`,
        confidence: 'low'
      };
    }
  }

  /**
   * Fetch page content (mock implementation for demo)
   */
  private async fetchPageContent(url: string): Promise<string> {
    // In production, this would make an actual HTTP request
    // For now, return mock HTML with structured data
    return `
      <html>
        <head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "Product",
              "name": "Classic Cotton T-Shirt",
              "brand": {"@type": "Brand", "name": "StyleBrand"},
              "offers": {"@type": "Offer", "price": "24.99", "priceCurrency": "USD"},
              "description": "Comfortable cotton t-shirt with relaxed fit",
              "image": ["https://example.com/tshirt1.jpg"],
              "additionalProperty": [
                {"@type": "PropertyValue", "name": "Material", "value": "100% Cotton"},
                {"@type": "PropertyValue", "name": "Fit", "value": "Relaxed"}
              ]
            }
          </script>
          <meta property="og:title" content="Classic Cotton T-Shirt - StyleBrand" />
          <meta property="og:image" content="https://example.com/tshirt1.jpg" />
          <meta property="og:price:amount" content="24.99" />
        </head>
        <body>
          <div class="size-chart">
            <table>
              <tr><th>Size</th><th>Chest</th><th>Length</th><th>Shoulder</th></tr>
              <tr><td>S</td><td>92cm</td><td>68cm</td><td>42cm</td></tr>
              <tr><td>M</td><td>100cm</td><td>70cm</td><td>44cm</td></tr>
              <tr><td>L</td><td>108cm</td><td>72cm</td><td>46cm</td></tr>
            </table>
          </div>
        </body>
      </html>
    `;
  }

  /**
   * Generic scraping using structured data
   */
  private async genericScrape(url: string, html: string): Promise<ScrapingResult> {
    try {
      // Parse JSON-LD structured data
      const jsonLd = this.extractJsonLd(html);
      const openGraph = this.extractOpenGraph(html);
      
      // Extract size chart
      const sizeChart = this.extractSizeChart(html);
      
      if (!jsonLd && !openGraph.title) {
        return {
          success: false,
          error: 'No structured data found',
          confidence: 'low'
        };
      }

      const data: GarmentInfo = {
        url,
        name: jsonLd?.name || openGraph.title || 'Unknown Product',
        brand: jsonLd?.brand?.name || this.extractBrandFromTitle(openGraph.title),
        price: jsonLd?.offers?.price ? `$${jsonLd.offers.price}` : openGraph.price,
        category: this.categorizeProduct(jsonLd?.name || openGraph.title || ''),
        images: this.extractImages(jsonLd, openGraph),
        description: jsonLd?.description || openGraph.description,
        material: this.extractMaterial(jsonLd),
        fabricStretch: this.guessFabricStretch(jsonLd?.description || ''),
        fit: this.guessFit(jsonLd?.description || ''),
        sizeChart,
        scrapedAt: new Date().toISOString()
      };

      return {
        success: true,
        data,
        confidence: jsonLd && sizeChart ? 'high' : 'medium'
      };
    } catch (error) {
      return {
        success: false,
        error: `Generic scraping failed: ${error.message}`,
        confidence: 'low'
      };
    }
  }

  /**
   * Extract JSON-LD structured data
   */
  private extractJsonLd(html: string): any {
    try {
      const jsonLdMatch = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
      if (jsonLdMatch) {
        return JSON.parse(jsonLdMatch[1].trim());
      }
    } catch (error) {
      console.warn('Failed to parse JSON-LD:', error);
    }
    return null;
  }

  /**
   * Extract OpenGraph metadata
   */
  private extractOpenGraph(html: string): any {
    const ogData: any = {};
    
    const ogRegexes = {
      title: /<meta property="og:title" content="([^"]*)"[^>]*>/,
      image: /<meta property="og:image" content="([^"]*)"[^>]*>/,
      description: /<meta property="og:description" content="([^"]*)"[^>]*>/,
      price: /<meta property="og:price:amount" content="([^"]*)"[^>]*>/
    };

    for (const [key, regex] of Object.entries(ogRegexes)) {
      const match = html.match(regex);
      if (match) {
        ogData[key] = match[1];
      }
    }

    return ogData;
  }

  /**
   * Extract size chart from HTML
   */
  private extractSizeChart(html: string): Record<string, GarmentMeasurements> {
    const sizeChart: Record<string, GarmentMeasurements> = {};
    
    // Look for table-based size charts
    const tableMatch = html.match(/<table[^>]*>(.*?)<\/table>/s);
    if (tableMatch) {
      const tableContent = tableMatch[1];
      
      // Extract rows
      const rowMatches = tableContent.match(/<tr[^>]*>(.*?)<\/tr>/gs);
      if (rowMatches && rowMatches.length > 1) {
        // Skip header row, process data rows
        for (let i = 1; i < rowMatches.length; i++) {
          const cellMatches = rowMatches[i].match(/<td[^>]*>(.*?)<\/td>/gs);
          if (cellMatches && cellMatches.length >= 4) {
            const size = this.extractTextContent(cellMatches[0]);
            const chest = this.parseNumber(this.extractTextContent(cellMatches[1]));
            const length = this.parseNumber(this.extractTextContent(cellMatches[2]));
            const shoulder = this.parseNumber(this.extractTextContent(cellMatches[3]));
            
            if (size && chest) {
              sizeChart[size] = { chest, length, shoulder };
            }
          }
        }
      }
    }

    return sizeChart;
  }

  /**
   * Extract text content from HTML element
   */
  private extractTextContent(html: string): string {
    return html.replace(/<[^>]*>/g, '').trim();
  }

  /**
   * Parse number from text (handles units like cm, inches)
   */
  private parseNumber(text: string): number | undefined {
    const match = text.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : undefined;
  }

  /**
   * Categorize product based on name/title
   */
  private categorizeProduct(name: string): GarmentInfo['category'] {
    const lowerName = name.toLowerCase();
    
    if (lowerName.includes('shirt') || lowerName.includes('tee') || lowerName.includes('top')) {
      return 'shirt';
    } else if (lowerName.includes('pant') || lowerName.includes('jean') || lowerName.includes('trouser')) {
      return 'pants';
    } else if (lowerName.includes('dress')) {
      return 'dress';
    } else if (lowerName.includes('jacket') || lowerName.includes('coat') || lowerName.includes('blazer')) {
      return 'jacket';
    }
    
    return 'other';
  }

  /**
   * Extract images from structured data
   */
  private extractImages(jsonLd: any, openGraph: any): string[] {
    const images: string[] = [];
    
    if (jsonLd?.image) {
      if (Array.isArray(jsonLd.image)) {
        images.push(...jsonLd.image);
      } else {
        images.push(jsonLd.image);
      }
    }
    
    if (openGraph.image) {
      images.push(openGraph.image);
    }
    
    return [...new Set(images)]; // Remove duplicates
  }

  /**
   * Extract brand name from product title
   */
  private extractBrandFromTitle(title: string): string | undefined {
    if (!title) return undefined;
    
    // Common patterns for brand extraction
    const patterns = [
      /^([A-Z][a-zA-Z]+)\s+/,  // Brand at start
      /\-\s+([A-Z][a-zA-Z]+)$/  // Brand at end after dash
    ];
    
    for (const pattern of patterns) {
      const match = title.match(pattern);
      if (match) {
        return match[1];
      }
    }
    
    return undefined;
  }

  /**
   * Extract material information
   */
  private extractMaterial(jsonLd: any): string | undefined {
    if (jsonLd?.additionalProperty) {
      for (const prop of jsonLd.additionalProperty) {
        if (prop.name?.toLowerCase().includes('material')) {
          return prop.value;
        }
      }
    }
    return undefined;
  }

  /**
   * Guess fabric stretch from description
   */
  private guessFabricStretch(description: string): 'none' | 'some' | 'high' {
    const lowerDesc = description.toLowerCase();
    
    if (lowerDesc.includes('stretch') || lowerDesc.includes('elastic') || lowerDesc.includes('spandex')) {
      return lowerDesc.includes('high stretch') ? 'high' : 'some';
    }
    
    return 'none';
  }

  /**
   * Guess fit from description
   */
  private guessFit(description: string): 'slim' | 'tailored' | 'relaxed' | 'oversized' {
    const lowerDesc = description.toLowerCase();
    
    if (lowerDesc.includes('slim') || lowerDesc.includes('fitted')) return 'slim';
    if (lowerDesc.includes('oversized') || lowerDesc.includes('loose')) return 'oversized';
    if (lowerDesc.includes('relaxed') || lowerDesc.includes('casual')) return 'relaxed';
    
    return 'tailored';
  }

  /**
   * Register default retailer adapters
   */
  private registerDefaultAdapters(): void {
    // Amazon adapter
    this.registerAdapter({
      name: 'Amazon',
      domains: ['amazon.com', 'amazon.co.uk', 'amazon.ca'],
      async scrape(url: string, html: string): Promise<ScrapingResult> {
        // Amazon-specific scraping logic would go here
        // For demo, return mock data
        return {
          success: true,
          confidence: 'medium',
          data: {
            url,
            name: 'Amazon Product',
            category: 'shirt',
            images: [],
            fabricStretch: 'none',
            fit: 'tailored',
            sizeChart: {
              'M': { chest: 100, length: 70, shoulder: 44 }
            },
            scrapedAt: new Date().toISOString()
          }
        };
      }
    });

    // Add more adapters for other retailers...
  }
}

// Export singleton instance
export const garmentScraper = new GarmentScraper();