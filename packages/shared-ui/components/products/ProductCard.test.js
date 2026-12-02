import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ProductCard from './ProductCard.vue';

const product = {
  id: 42,
  name: 'روتر سازمانی',
  price: 1250000,
  finalPrice: 1250000,
  discount: 0,
  rating: 0,
  reviewsCount: 0,
  company: { name: 'تأمین‌کننده نمونه' },
  retailEnabled: true,
  specs: {},
};

const mountCard = (props = {}) => mount(ProductCard, {
  props: { product, ...props },
  global: {
    stubs: {
      Card: { template: '<article><slot name="header" /><slot name="content" /><slot name="footer" /></article>' },
      Button: {
        props: ['label', 'ariaLabel'],
        emits: ['click'],
        template: '<button :data-label="label" @click="$emit(\'click\')">{{ label }}</button>',
      },
      Badge: true,
      Rating: true,
    },
  },
});

describe('ProductCard B2C controls', () => {
  it('hides cart and wishlist actions by default', () => {
    const wrapper = mountCard();
    expect(wrapper.find('.product-wishlist').exists()).toBe(false);
    expect(wrapper.find('[data-label="افزودن به سبد"]').exists()).toBe(false);
    expect(wrapper.find('[data-label="مشاهده محصول"]').exists()).toBe(true);
  });

  it('exposes wishlist and retail cart actions only when enabled by the storefront', () => {
    const wrapper = mountCard({ showCommerceActions: true });
    expect(wrapper.find('.product-wishlist').exists()).toBe(true);
    expect(wrapper.find('[data-label="افزودن به سبد"]').exists()).toBe(true);
  });
});


describe('ProductCard public Product API projection', () => {
  it('renders title, primary image, specifications and authoritative price tiers', () => {
    const wrapper = mountCard({
      product: {
        id: 99,
        title: 'روتر عمومی',
        brand: 'Cisco',
        images: [{ url: '/uploads/router.webp' }],
        prices: [{ minQuantity: 1, maxQuantity: null, price: 250000, validFrom: null, validTo: null }],
        retailEnabled: true,
        specifications: { ram: '16GB', storage: '512GB' },
        company: { name: 'فروشنده فعال' },
      },
    });

    expect(wrapper.find('.product-name').text()).toBe('روتر عمومی');
    expect(wrapper.find('.product-image').attributes('src')).toBe('/uploads/router.webp');
    expect(wrapper.find('.final-price').text()).not.toBe('استعلامی');
    expect(wrapper.find('.product-feature').text()).toContain('16GB');
    expect(wrapper.find('.product-sales-mode').text()).toBe('قیمت خرده‌فروشی');
  });

  it('does not display a fabricated zero price when the public product has no price tier', () => {
    const wrapper = mountCard({
      product: { id: 100, title: 'استعلامی', prices: [], retailEnabled: false },
    });

    expect(wrapper.find('.final-price').text()).toBe('استعلامی');
    expect(wrapper.find('.final-price').text()).not.toContain('۰');
  });
});


it('keeps cart disabled for inquiry-only products even when storefront actions are enabled', () => {
  const wrapper = mountCard({
    showCommerceActions: true,
    product: { id: 101, title: 'B2B inquiry product', retailEnabled: false, prices: [] },
  });
  expect(wrapper.find('.product-wishlist').exists()).toBe(true);
  expect(wrapper.find('[data-label="افزودن به سبد"]').exists()).toBe(false);
});
