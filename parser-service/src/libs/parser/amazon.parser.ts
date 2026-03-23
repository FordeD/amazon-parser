import { ParsedCategoryPage, ParsedProduct, ParsedReview, ParsedSeller } from '@libs/types';
import * as cheerio from 'cheerio';

type CheerioAPI = cheerio.CheerioAPI;

export class AmazonParser {
  parseCategoryPage(html: string, baseUrl: string): ParsedCategoryPage {
    const $ = cheerio.load(html);
    const products: { asin: string; url: string }[] = [];

    $('div[role="listitem"][data-component-type="s-search-result"]').each((_, element) => {
      const $el = $(element);
      const asin = $el.attr('data-asin');
      
      if (!asin || asin.length !== 10 || !/^[A-Z0-9]{10}$/.test(asin)) return;

      let href = $el.find('div[data-cy="title-recipe"] > a').first().attr('href');
      
      if (!href) {
        const links = $el.find(`a[href*="/dp/${asin}/"]`);
        if (links.length > 0) href = links.first().attr('href');
      }

      if (!href) href = `/dp/${asin}`;

      const url = href.startsWith('http') ? href : `https://www.amazon.com${href}`;
      products.push({ asin, url });
    });

    const nextPage = $('a.s-pagination-item.s-pagination-next.s-pagination-button.s-pagination-button-accessibility.s-pagination-separator').attr('href');
    const nextPageUrl = nextPage
      ? nextPage.startsWith('http') ? nextPage : `https://www.amazon.com${nextPage}`
      : undefined;

    return { products, nextPageUrl };
  }

  parseProductPage(html: string, url: string): ParsedProduct | null {
    const $ = cheerio.load(html);
    const asinMatch = url.match(/\/dp\/([A-Z0-9]{10})/);
    const asin = asinMatch?.[1];

    if (!asin) return null;

    // Title
    const title = $('span#productTitle').first().text().trim();
    if (!title) return null;

    // Seller URL (без имени)
    const sellerLink = $('a#bylineInfo').attr('href');
    const sellerUrl = sellerLink 
      ? sellerLink.startsWith('http') ? sellerLink : `https://www.amazon.com${sellerLink}`
      : undefined;

    // Price
    let currentPrice: number | undefined;
    let currency = 'USD';
    
    const priceWhole = $('span.a-price-whole').first().text().trim();
    const priceFraction = $('span.a-price-fraction').first().text().trim();
    const priceSymbol = $('span.a-price-symbol').first().text().trim();
    
    if (priceWhole) {
      const whole = parseInt(priceWhole.replace(/[^0-9]/g, ''), 10);
      const fraction = priceFraction ? parseInt(priceFraction.replace(/[^0-9]/g, ''), 10) : 0;
      currentPrice = whole + (fraction / 100);
    }
    if (priceSymbol) currency = priceSymbol;

    // Features - с удалением дубликатов
    const featuresSet = new Set<string>();
    $('#feature-bullets ul li, #feature-bullets .a-list-item').each((_, li) => {
      const text = $(li).text().trim();
      if (text && !featuresSet.has(text)) {
        featuresSet.add(text);
      }
    });
    const features = Array.from(featuresSet);

    // Description - только первые 2 features или короче
    const description = features.slice(0, 2).join(' ');

    // Specifications - только чистые данные без JavaScript
    const specifications: Record<string, string> = {};
    $('div#productDetails_expanderTables_depthLeftSections, div#productDetails_expanderTables_depthRightSections')
      .find('> div > div > div > table tr')
      .each((_, row) => {
        const $row = $(row);
        const key = $row.find('th').first().text().trim();
        let value = $row.find('td').first().text().trim();
        
        // Пропускаем поля с JavaScript или мусором
        if (!key || !value) return;
        if (value.includes('P.when(') || value.includes('function(') || value.includes('ue.count')) return;
        if (key === 'Customer Reviews' && value.includes('var dpAcr')) return;
        
        // Очищаем Customer Reviews - оставляем только рейтинг
        if (key === 'Customer Reviews') {
          const ratingMatch = value.match(/^([\d.]+)\s/);
          if (ratingMatch) {
            value = ratingMatch[1];
          } else {
            return; // Пропускаем если не удалось извлечь рейтинг
          }
        }
        
        // Пропускаем слишком длинные значения (вероятно мусор)
        if (value.length > 500) return;
        
        specifications[key] = this.cleanHtml(value);
      });

    // Rating
    const ratingText = $('span.a-declarative > a > span.a-size-small.a-color-base').first().text().trim();
    const avgRating = ratingText ? parseFloat(ratingText.match(/([0-9.]+)/)?.[1] || '') : undefined;

    // Reviews count
    const reviewsLink = $('a[data-hook="see-all-reviews-link-foot"]').first().attr('href');
    const reviewsTotal = reviewsLink 
      ? parseInt(reviewsLink.match(/([0-9,]+)/)?.[0]?.replace(/,/g, '') || '0', 10)
      : undefined;

    // Main image
    const mainImage = $('#imgTagWrapperId img').attr('src') || $('#landingImage').attr('data-a-dynamic-image');

    // Availability
    const availabilityText = $('#availability span').first().text().trim();
    const inStock = !availabilityText || (
      !availabilityText.toLowerCase().includes('unavailable') && 
      !availabilityText.toLowerCase().includes('out of stock')
    );

    return {
      asin,
      title: this.cleanHtml(title),
      description: this.cleanHtml(description),
      brand: undefined,  // Будет заполнено из Seller
      sellerUrl,
      currentPrice,
      currency,
      avgRating,
      reviewsTotal,
      inStock,
      mainImage: mainImage || undefined,
      features: features.map(f => this.cleanHtml(f)),
      specifications,
      amazonUrl: url,
    };
  }

  parseSellerPage(html: string): ParsedSeller | null {
    const $ = cheerio.load(html);
    const sellerName = $('ol.Breadcrumbs__breadcrumbListItem__A2w9q > li > a > span').first().text().trim();
    if (!sellerName) return null;
    return { name: this.cleanHtml(sellerName), url: '' };
  }

  parseReviewsPage(html: string): ParsedReview[] {
    const $ = cheerio.load(html);
    const reviews: ParsedReview[] = [];

    // Try multiple selectors for Amazon reviews (they change frequently)
    let reviewElements = $('li[data-hook="review"]');
    console.log(`[AmazonParser] Found ${reviewElements.length} reviews with li[data-hook="review"]`);
    
    // Fallback 1: Any element with data-hook="review"
    if (reviewElements.length === 0) {
      reviewElements = $('[data-hook="review"]');
      console.log(`[AmazonParser] Found ${reviewElements.length} reviews with [data-hook="review"]`);
    }
    
    // Fallback 2: Elements with class "review" and id starting with R (Amazon review ID pattern)
    if (reviewElements.length === 0) {
      reviewElements = $('.review.aok-relative').filter((_, el) => {
        const id = $(el).attr('id');
        return id ? id.startsWith('R') : false;
      });
      console.log(`[AmazonParser] Found ${reviewElements.length} reviews with .review.aok-relative`);
    }
    
    reviewElements.each((_, element) => {
      const $el = $(element);
      const review = this.parseReview($el);
      if (review) {
        reviews.push(review);
      }
    });

    console.log(`[AmazonParser] Successfully parsed ${reviews.length} reviews`);
    return reviews;
  }

  private parseReview($el: cheerio.Cheerio<any>): ParsedReview | null {
    // Review ID
    const reviewId = $el.attr('id') || `review_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Author name: Try multiple selectors
    let authorName = $el.find('.a-profile .a-profile-content .a-profile-name').first().text().trim();
    
    // Fallback: data-hook selector
    if (!authorName) {
      authorName = $el.find('[data-hook="review-author"] a span, [data-hook="review-author"] span').first().text().trim();
    }
    
    if (!authorName) {
      return null;
    }

    // Rating: Try multiple selectors
    let rating = 0;
    let ratingElements = $el.find('[data-hook="review-star-rating"] .a-icon-alt');
    
    // Fallback: class-based selector
    if (ratingElements.length === 0) {
      ratingElements = $el.find('.a-icon-star .a-icon-alt');
    }
    
    if (ratingElements.length > 0) {
      const ratingText = ratingElements.first().text().trim();
      const ratingMatch = ratingText.match(/([0-9.]+)/);
      if (ratingMatch) {
        rating = parseFloat(ratingMatch[1]);
      }
    }

    // Review date: Try multiple selectors
    let dateText = $el.find('[data-hook="review-date"]').first().text().trim();
    
    // Fallback: class-based selector
    if (!dateText) {
      dateText = $el.find('.review-date').first().text().trim();
    }
    
    const reviewDate = this.parseDate(dateText);

    // Review text: Try multiple selectors
    let reviewTextElements = $el.find('[data-hook="review-body"] > span');
    
    // Fallback: class-based selector
    if (reviewTextElements.length === 0) {
      reviewTextElements = $el.find('.review-text, .review-text-content').first().find('span');
    }
    
    let body: string | undefined;
    if (reviewTextElements.length > 0) {
      const rawText = reviewTextElements.first().html() || reviewTextElements.first().text();
      // Remove HTML tags
      body = rawText
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    // Helpful votes: [data-hook="helpful-vote-statement"]
    const helpfulText = $el.find('[data-hook="helpful-vote-statement"]').first().text().trim();
    const helpfulMatch = helpfulText.match(/([0-9]+)/);
    const helpfulVotes = helpfulMatch ? parseInt(helpfulMatch[1], 10) : 0;

    // Verified purchase: [data-hook="avp-badge"]
    const verifiedText = $el.find('[data-hook="avp-badge"]').first().text().trim();
    const verified = verifiedText.toLowerCase().includes('verified');

    return {
      reviewId,
      body,
      rating,
      authorName,
      reviewDate,
      helpfulVotes,
      verified,
    };
  }

  private cleanHtml(text: string): string {
    if (!text) return '';
    return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }

  private parseDate(dateText: string): Date | undefined {
    if (!dateText) return undefined;

    const match = dateText.match(/on ([A-Za-z]+ \d{1,2},? \d{4})/);
    if (match) {
      const date = new Date(match[1]);
      if (!isNaN(date.getTime())) return date;
    }

    const relativeMatch = dateText.match(/(\d+) (day|week|month|year)s? ago/);
    if (relativeMatch) {
      const [, value, unit] = relativeMatch;
      const now = new Date();
      const multiplier = unit === 'day' ? 1 : unit === 'week' ? 7 : unit === 'month' ? 30 : 365;
      now.setDate(now.getDate() - parseInt(value, 10) * multiplier);
      return now;
    }

    return undefined;
  }
}
