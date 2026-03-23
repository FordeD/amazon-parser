import { ParsedCategoryPage, ParsedProduct, ParsedReview, ParsedSeller } from '@libs/types';
import * as cheerio from 'cheerio';

export class AmazonParser {
  private readonly BASE_URL = 'https://www.amazon.com';

  // Селекторы для парсинга страницы поиска
  private readonly fetchListProductsFilter =
    'div[role="listitem"][data-component-type="s-search-result"]';
  private readonly fetchProductHrefFilter = 'div[data-cy="title-recipe"] > a';
  private readonly fetchNextPageListProductsFilter =
    'a.s-pagination-item.s-pagination-next.s-pagination-button.s-pagination-button-accessibility.s-pagination-separator';

  // Селекторы для парсинга страницы продукта
  private readonly fetchProductTitleFilter = 'span#productTitle';
  private readonly fetchProductSellerUrl = 'a#bylineInfo';
  private readonly fetchProductPriceFilters = {
    whole: 'span.a-price-whole',
    fraction: 'span.a-price-fraction',
    symbol: 'span.a-price-symbol',
  };
  private readonly fetchProductFeaturesFilter =
    '#feature-bullets ul li, #feature-bullets .a-list-item';
  private readonly fetchProductSpecificationsFilter =
    'div#productDetails_expanderTables_depthLeftSections, div#productDetails_expanderTables_depthRightSections';
  private readonly fetchProductRating = 'span.a-declarative > a > span.a-size-small.a-color-base';
  private readonly fetchProductReviewsLink = 'a[data-hook="see-all-reviews-link-foot"]';
  private readonly fetchProductMainImage = '#imgTagWrapperId img';
  private readonly fetchProductLandingImage = '#landingImage';
  private readonly fetchProductAviability = '#availability span';

  // Селекторы для парсинга страницы продавца
  private readonly fetchSellerName = 'ol.Breadcrumbs__breadcrumbListItem__A2w9q > li > a > span';

  // Селекторы для парсинга страницы отзывов
  private readonly fetchReviewElements = 'li[data-hook="review"]';
  private readonly fetchReviewItem = '[data-hook="review"]';
  private readonly fetchReviewItemAlt = '.review.aok-relative';
  private readonly fetchReviewAuthorName = '.a-profile .a-profile-content .a-profile-name';
  private readonly fetchReviewAuthorNameAlt = '[data-hook="review-author"] a span, [data-hook="review-author"] span';
  private readonly fetchReviewRating = '[data-hook="review-star-rating"] .a-icon-alt, [data-hook="review-rating"] .a-icon-alt';
  private readonly fetchReviewRatingAlt = '.a-icon-star .a-icon-alt';
  private readonly fetchReviewDate = '[data-hook="review-date"]';
  private readonly fetchReviewDateAlt = '.review-date';
  private readonly fetchReviewText = '[data-hook="review-body"] > span';
  private readonly fetchReviewTextAlt = '.review-text, .review-text-content';
  private readonly fetchHelpfulVotes = '[data-hook="helpful-vote-statement"]';
  private readonly fetchVerifiedPurchase = '[data-hook="avp-badge"]';

  parseCategoryPage(html: string, baseUrl: string): ParsedCategoryPage {
    const $ = cheerio.load(html);
    const products: { asin: string; url: string }[] = [];

    $(this.fetchListProductsFilter).each((_, element) => {
      const $el = $(element);
      const asin = $el.attr('data-asin');
      if (!asin || asin.length !== 10 || !/^[A-Z0-9]{10}$/.test(asin)) return;

      let href = $el.find(this.fetchProductHrefFilter).first().attr('href');
      if (!href) {
        const links = $el.find(`a[href*="/dp/${asin}/"]`);
        if (links.length > 0) href = links.first().attr('href');
      }

      if (!href) href = `/dp/${asin}`;

      const url = href.startsWith('http') ? href : `${this.BASE_URL}${href}`;
      products.push({ asin, url });
    });

    const nextPage = $(this.fetchNextPageListProductsFilter).attr('href');
    const nextPageUrl = nextPage
      ? nextPage.startsWith('http')
        ? nextPage
        : `${this.BASE_URL}${nextPage}`
      : undefined;

    return { products, nextPageUrl };
  }

  parseProductPage(html: string, url: string): ParsedProduct | null {
    const $ = cheerio.load(html);
    const asinMatch = url.match(/\/dp\/([A-Z0-9]{10})/);
    const asin = asinMatch?.[1];

    if (!asin) return null;

    // Title
    const title = $(this.fetchProductTitleFilter).first().text().trim();
    if (!title) return null;

    // Seller URL
    const sellerLink = $(this.fetchProductSellerUrl).attr('href');
    const sellerUrl = sellerLink
      ? sellerLink.startsWith('http')
        ? sellerLink
        : `${this.BASE_URL}${sellerLink}`
      : undefined;

    // Price
    let currentPrice: number | undefined;
    let currency = 'USD';

    const priceWhole = $(this.fetchProductPriceFilters.whole).first().text().trim();
    const priceFraction = $(this.fetchProductPriceFilters.fraction).first().text().trim();
    const priceSymbol = $(this.fetchProductPriceFilters.symbol).first().text().trim();

    if (priceWhole) {
      const whole = parseInt(priceWhole.replace(/[^0-9]/g, ''), 10);
      const fraction = priceFraction ? parseInt(priceFraction.replace(/[^0-9]/g, ''), 10) : 0;
      currentPrice = parseFloat(`${whole}.${fraction}`);
    }
    if (priceSymbol) currency = priceSymbol;

    // Features - с удалением дубликатов
    const featuresSet = new Set<string>();
    $(this.fetchProductFeaturesFilter).each((_, li) => {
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
    $(this.fetchProductSpecificationsFilter)
      .find('> div > div > div > table tr')
      .each((_, row) => {
        const $row = $(row);
        const key = $row.find('th').first().text().trim();
        let value = $row.find('td').first().text().trim();
        if (!key || !value) return;
        if (value.includes('P.when(') || value.includes('function(') || value.includes('ue.count'))
          return;
        if (key === 'Customer Reviews' && value.includes('var dpAcr')) return;

        if (key === 'Customer Reviews') {
          const ratingMatch = value.match(/^([\d.]+)\s/);
          if (ratingMatch) {
            value = ratingMatch[1];
          } else {
            return;
          }
        }
        if (value.length > 500) return;
        specifications[key] = this.cleanHtml(value);
      });

    // Rating
    const ratingText = $(this.fetchProductRating).first().text().trim();
    const avgRating = ratingText ? parseFloat(ratingText.match(/([0-9.]+)/)?.[1] || '') : undefined;

    // Reviews count
    const reviewsLink = $(this.fetchProductReviewsLink).first().attr('href');
    const reviewsTotal = reviewsLink
      ? parseInt(reviewsLink.match(/([0-9,]+)/)?.[0]?.replace(/,/g, '') || '0', 10)
      : undefined;

    // Main image
    const mainImage =
      $(this.fetchProductMainImage).attr('src') || $(this.fetchProductLandingImage).attr('data-a-dynamic-image');

    // Availability
    const availabilityText = $(this.fetchProductAviability).first().text().trim();
    const inStock =
      !availabilityText ||
      (!availabilityText.toLowerCase().includes('unavailable') &&
        !availabilityText.toLowerCase().includes('out of stock'));

    return {
      asin,
      title: this.cleanHtml(title),
      description: this.cleanHtml(description),
      brand: undefined, // Будет заполнено из Seller
      sellerUrl,
      currentPrice,
      currency,
      avgRating,
      reviewsTotal,
      inStock,
      mainImage: mainImage || undefined,
      features: features.map((f) => this.cleanHtml(f)),
      specifications,
      amazonUrl: url,
    };
  }

  parseSellerPage(html: string): ParsedSeller | null {
    const $ = cheerio.load(html);
    const sellerName = $(this.fetchSellerName)
      .first()
      .text()
      .trim();
    if (!sellerName) return null;
    return { name: this.cleanHtml(sellerName), url: '' };
  }

  parseReviewsPage(html: string): ParsedReview[] {
    const $ = cheerio.load(html);
    const reviews: ParsedReview[] = [];

    let reviewElements = $(this.fetchReviewElements);
    console.log(
      `[AmazonParser] Found ${reviewElements.length} reviews with li[data-hook="review"]`,
    );

    // Main selector
    if (reviewElements.length === 0) {
      reviewElements = $(this.fetchReviewItem);
      console.log(
        `[AmazonParser] Found ${reviewElements.length} reviews with [data-hook="review"]`,
      );
    }

    // Alt selector 2
    if (reviewElements.length === 0) {
      reviewElements = $(this.fetchReviewItemAlt).filter((_, el) => {
        const id = $(el).attr('id');
        return id ? id.startsWith('R') : false;
      });
      console.log(
        `[AmazonParser] Found ${reviewElements.length} reviews with .review.aok-relative`,
      );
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
    const reviewId =
      $el.attr('id') || `review_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Author name selector
    let authorName = $el.find(this.fetchReviewAuthorName).first().text().trim();

    // Author name alt selector
    if (!authorName) {
      authorName = $el.find(this.fetchReviewAuthorNameAlt).first().text().trim();
    }

    if (!authorName) {
      return null;
    }

    // Rating selector
    let rating = 0;
    let ratingElements = $el.find(this.fetchReviewRating);

    // Rating alt selector
    if (ratingElements.length === 0) {
      ratingElements = $el.find(this.fetchReviewRatingAlt);
    }

    if (ratingElements.length > 0) {
      const ratingText = ratingElements.first().text().trim();
      const ratingMatch = ratingText.match(/([0-9.]+)/);
      if (ratingMatch) {
        rating = parseFloat(ratingMatch[1]);
      }
    }

    // Review date selector
    let dateText = $el.find(this.fetchReviewDate).first().text().trim();

    // Review date alt selector
    if (!dateText) {
      dateText = $el.find(this.fetchReviewDateAlt).first().text().trim();
    }

    const reviewDate = this.parseDate(dateText);

    // Review text selector
    let reviewTextElements = $el.find(this.fetchReviewText);

    // Review text alt selector
    if (reviewTextElements.length === 0) {
      reviewTextElements = $el.find(this.fetchReviewTextAlt).first().find('span');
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

    // Helpful votes selector
    const helpfulText = $el.find(this.fetchHelpfulVotes).first().text().trim();
    const helpfulMatch = helpfulText.match(/([0-9]+)/);
    const helpfulVotes = helpfulMatch ? parseInt(helpfulMatch[1], 10) : 0;

    // Verified purchase selector
    const verifiedText = $el.find(this.fetchVerifiedPurchase).first().text().trim();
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
    return text
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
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
