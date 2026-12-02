<template>
  <!-- Skeleton variant -->
  <div v-if="skeleton" class="product-card product-card--skeleton">
    <div class="product-card-skeleton">
      <div class="sk-image"></div>
      <div class="sk-body">
        <div class="sk-line sk-line--lg"></div>
        <div class="sk-line sk-line--sm"></div>
        <div class="sk-line sk-line--md"></div>
        <div class="sk-price-row">
          <div class="sk-price"></div>
          <div class="sk-price sk-price--old"></div>
        </div>
        <div class="sk-actions">
          <div class="sk-btn"></div>
          <div class="sk-btn"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Normal variant -->
  <div v-else class="product-card">
    <Card class="product-card-inner">
      <template #header>
        <div class="product-media">
          <img
            :src="productImage"
            :alt="productTitle || 'تصویر محصول'"
            width="640"
            height="480"
            loading="lazy"
            decoding="async"
            class="product-image"
          />
          <div v-if="product.discount > 0" class="product-discount">
            <Badge :value="`${product.discount}%`" severity="danger" class="discount-badge" />
          </div>
          <div v-if="showCommerceActions" class="product-wishlist">
            <Button
              type="button"
              icon="pi pi-heart"
              :aria-label="product.isInWishlist ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'"
              :aria-pressed="Boolean(product.isInWishlist)"
              :class="['p-button-rounded', 'p-button-text', 'p-button-plain', { 'is-active': product.isInWishlist }]"
              @click="$emit('toggle-wishlist', product)"
            />
          </div>
        </div>
      </template>
      <template #content>
        <div class="product-info">
          <div class="product-info-head">
            <div>
              <h3 class="product-name">{{ productTitle }}</h3>
              <p v-if="product.company?.name" class="product-company">{{ product.company.name }}</p>
            </div>
          </div>

          <div v-if="Number(product.rating) > 0" class="product-rating">
            <Rating :modelValue="Number(product.rating)" :cancel="false" readonly />
            <span v-if="Number(product.reviewsCount) > 0" class="product-reviews-count">({{ product.reviewsCount }})</span>
          </div>

          <div class="price-section">
            <span v-if="product.discount > 0 && Number(product.price) > 0" class="original-price">
              {{ formatPrice(product.price) }}
            </span>
            <span class="final-price">{{ priceLabel }}</span>
            <span class="product-sales-mode">{{ salesModeLabel }}</span>
          </div>

          <div class="product-features">
            <div v-if="productSpecs.ram" class="product-feature">
              <i class="pi pi-memory" aria-hidden="true"></i>
              <span>RAM: {{ productSpecs.ram }}</span>
            </div>
            <div v-if="productSpecs.storage" class="product-feature">
              <i class="pi pi-hard-drive" aria-hidden="true"></i>
              <span>حافظه: {{ productSpecs.storage }}</span>
            </div>
            <div v-if="productSpecs.cpu" class="product-feature">
              <i class="pi pi-cog" aria-hidden="true"></i>
              <span>پردازنده: {{ productSpecs.cpu }}</span>
            </div>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="product-actions">
          <Button
            label="مشاهده محصول"
            icon="pi pi-eye"
            class="p-button-outlined product-action"
            @click="$emit('view-product', product)"
          />
          <Button
            v-if="showCommerceActions && product.retailEnabled && currentRetailPrice != null"
            label="افزودن به سبد"
            icon="pi pi-shopping-cart"
            class="p-button-primary product-action"
            @click="$emit('add-to-cart', product)"
          />
        </div>
      </template>
    </Card>
  </div>
</template>

<script setup>
import Card from 'primevue/card'
import Button from 'primevue/button'
import Badge from 'primevue/badge'
import Rating from 'primevue/rating'
import { computed } from 'vue'

const productTitle = computed(() => props.product.title || props.product.name || 'محصول بدون عنوان')
const productImage = computed(() => props.product.image || props.product.primaryImage?.url || props.product.images?.[0]?.url || '/placeholder-product.jpg')
const productSpecs = computed(() => props.product.specs || props.product.specifications || {})

function isTierCurrent(tier, now = Date.now()) {
  const validFrom = tier?.validFrom ? new Date(tier.validFrom).getTime() : Number.NEGATIVE_INFINITY
  const validTo = tier?.validTo ? new Date(tier.validTo).getTime() : Number.POSITIVE_INFINITY
  return (!Number.isFinite(validFrom) || validFrom <= now) && (!Number.isFinite(validTo) || validTo >= now)
}

const currentRetailPrice = computed(() => {
  const directPrice = Number(props.product.finalPrice ?? props.product.price)
  if (Number.isFinite(directPrice) && directPrice > 0) return directPrice
  const tiers = Array.isArray(props.product.prices) ? props.product.prices : []
  const tier = tiers.find((item) => {
    const minQuantity = Number(item?.minQuantity ?? item?.minOrderQty ?? 1)
    const maxQuantity = item?.maxQuantity == null ? Number.POSITIVE_INFINITY : Number(item.maxQuantity)
    return minQuantity <= 1 && maxQuantity >= 1 && isTierCurrent(item) && Number(item?.price ?? item?.unitPrice) > 0
  })
  const price = Number(tier?.price ?? tier?.unitPrice)
  return Number.isFinite(price) && price > 0 ? price : null
})

const salesModeLabel = computed(() => {
  const tiers = Array.isArray(props.product.prices) ? props.product.prices : []
  if (props.product.retailEnabled && currentRetailPrice.value != null) return 'قیمت خرده‌فروشی'
  if (tiers.length > 0) return 'قیمت پله‌ای'
  return 'استعلامی'
})

const priceLabel = computed(() => {
  if (props.product.retailEnabled && currentRetailPrice.value != null) return formatPrice(currentRetailPrice.value)
  const tiers = Array.isArray(props.product.prices) ? props.product.prices : []
  const currentTier = tiers.find((tier) => isTierCurrent(tier))
  const tierPrice = Number(currentTier?.unitPrice ?? currentTier?.price)
  if (tiers.length > 0) return Number.isFinite(tierPrice) && tierPrice > 0 ? `از ${formatPrice(tierPrice)}` : 'قیمت پله‌ای'
  return 'استعلامی'
})

const props = defineProps({
  skeleton: { type: Boolean, default: false },
  // Storefront enables wishlist for public products and cart only for retail-enabled products with a valid price.
  showCommerceActions: { type: Boolean, default: false },
  product: {
    type: Object,
    required: false,
    default: () => ({
      id: '',
      name: '',
      title: '',
      image: '',
      images: [],
      prices: [],
      price: null,
      finalPrice: null,
      retailEnabled: false,
      discount: 0,
      rating: 0,
      reviewsCount: 0,
      company: null,
      specs: {},
      specifications: {},
      isInWishlist: false
    })
  }
})

defineEmits(['add-to-cart', 'view-product', 'toggle-wishlist'])

const formatPrice = (price) => {
  return new Intl.NumberFormat('fa-IR', {
    style: 'currency',
    currency: 'IRR'
  }).format(price)
}
</script>

<style scoped>
.product-card {
  direction: rtl;
  width: 100%;
  max-width: 210px;
  height: 100%;
}

.product-card-inner {
  height: 100%;
}

 .product-card :deep(.p-card) {
  height: 100%;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
}

.product-card :deep(.p-card-body) {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.product-card :deep(.p-card-header) {
  padding: 0;
}

.product-card :deep(.p-card-content) {
  padding: 11px;
  flex: 1;
}

.product-card :deep(.p-card-footer) {
  padding: 10px 11px 11px;
  border-top: 1px solid var(--ds-color-border);
}

.product-media {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
}

.product-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 10px;
  border-radius: 0;
}

.product-discount {
  position: absolute;
  top: var(--ds-space-2);
  inset-inline-start: var(--ds-space-2);
  z-index: 2;
}

.product-wishlist {
  position: absolute;
  top: var(--ds-space-2);
  inset-inline-end: var(--ds-space-2);
  z-index: 2;
}

.product-wishlist :deep(.is-active) {
  color: var(--ds-color-danger);
}

.discount-badge {
  font-size: 0.75rem;
  padding: 0.25rem 0.5rem;
}

.product-info-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: var(--ds-space-2);
}

.product-name {
  font-weight: var(--ds-font-weight-semibold);
  font-size: 13px;
  line-height: 1.8;
  margin: 0 0 var(--ds-space-1) 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 44px;
}

.product-company {
  font-size: 10px;
  color: var(--ds-color-text-muted);
  margin: 0;
}

.product-rating {
  display: flex;
  align-items: center;
  gap: var(--ds-space-2);
  margin-bottom: 8px;
}

.product-reviews-count {
  font-size: var(--ds-font-size-sm);
  color: var(--ds-color-text-muted);
}

.price-section {
  display: flex;
  align-items: center;
  gap: var(--ds-space-2);
  margin-bottom: 8px;
}

.original-price {
  text-decoration: line-through;
  color: var(--ds-color-text-muted);
  font-size: var(--ds-font-size-sm);
}

.final-price {
  color: var(--ds-color-primary);
  font-weight: var(--ds-font-weight-bold);
  font-size: .9rem;
}

.product-features {
  margin-top: var(--ds-space-2);
  display: flex;
  flex-direction: column;
  gap: var(--ds-space-1);
  font-size: 10px;
  color: var(--ds-color-text-muted);
}

.product-feature {
  display: flex;
  align-items: center;
  gap: var(--ds-space-2);
}

.product-feature i {
  font-size: var(--ds-font-size-xs);
  color: var(--ds-color-primary);
}

.product-actions {
  display: flex;
  gap: var(--ds-space-2);
}

.product-action {
  flex: 1;
}

/* Skeleton */
.product-card--skeleton {
  height: 100%;
}
.product-card-skeleton {
  background: var(--ds-color-surface);
  border: 1px solid var(--ds-color-border);
  border-radius: var(--ds-radius-md);
  overflow: hidden;
  height: 100%;
  display: flex;
  flex-direction: column;
}
.sk-image {
  aspect-ratio: 4 / 5;
  background: linear-gradient(
    90deg,
    var(--ds-color-surface-alt) 25%,
    var(--ds-color-surface-hover) 37%,
    var(--ds-color-surface-alt) 63%
  );
  background-size: 400% 100%;
  animation: sk-shimmer 1.4s ease infinite;
}
.sk-body {
  padding: 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}
.sk-line {
  height: var(--ds-space-3);
  border-radius: var(--ds-radius-sm);
  background: linear-gradient(
    90deg,
    var(--ds-color-surface-alt) 25%,
    var(--ds-color-surface-hover) 37%,
    var(--ds-color-surface-alt) 63%
  );
  background-size: 400% 100%;
  animation: sk-shimmer 1.4s ease infinite;
}
.sk-line--lg { width: 80%; height: var(--ds-space-4); }
.sk-line--md { width: 60%; }
.sk-line--sm { width: 40%; height: var(--ds-space-2); }
.sk-price-row {
  display: flex;
  align-items: center;
  gap: var(--ds-space-2);
}
.sk-price {
  width: 5rem;
  height: var(--ds-space-5);
  border-radius: var(--ds-radius-sm);
  background: linear-gradient(
    90deg,
    var(--ds-color-surface-alt) 25%,
    var(--ds-color-surface-hover) 37%,
    var(--ds-color-surface-alt) 63%
  );
  background-size: 400% 100%;
  animation: sk-shimmer 1.4s ease infinite;
}
.sk-price--old {
  width: 3rem;
  height: var(--ds-space-3);
}
.sk-actions {
  display: flex;
  gap: var(--ds-space-2);
  margin-top: auto;
  padding-top: var(--ds-space-3);
  border-top: 1px solid var(--ds-color-border);
}
.sk-btn {
  flex: 1;
  height: 2.5rem;
  border-radius: var(--ds-radius-md);
  background: linear-gradient(
    90deg,
    var(--ds-color-surface-alt) 25%,
    var(--ds-color-surface-hover) 37%,
    var(--ds-color-surface-alt) 63%
  );
  background-size: 400% 100%;
  animation: sk-shimmer 1.4s ease infinite;
}
@keyframes sk-shimmer {
  0% { background-position: 100% 50%; }
  100% { background-position: 0 50%; }
}
@media (prefers-reduced-motion: reduce) {
  .sk-image,
  .sk-line,
  .sk-price,
  .sk-btn {
    animation: none;
  }
}

.product-card :deep(.p-card) {
  border: 1px solid var(--ds-color-border);
  border-radius: var(--ds-radius-md);
  background: var(--ds-color-surface);
  box-shadow: none;
  overflow: hidden;
  transition: border-color var(--ds-transition-fast), background-color var(--ds-transition-fast);
}
.product-card:not(.product-card--skeleton):hover :deep(.p-card) {
  border-color: var(--ds-color-primary);
  background: var(--ds-color-surface-hover);
}


/* Shared product cards: real imagery, compact metadata and deliberate action hierarchy. */
.product-card :deep(.p-card) {
  border: 1px solid var(--ds-color-border);
  border-radius: var(--ds-radius-lg);
  background: var(--ds-color-surface);
  box-shadow: var(--ds-shadow-xs);
  transition: border-color var(--ds-transition-fast), box-shadow var(--ds-transition-fast), transform var(--ds-transition-fast);
}
.product-card:not(.product-card--skeleton):hover :deep(.p-card) {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--ds-color-primary) 35%, var(--ds-color-border));
  background: var(--ds-color-surface);
  box-shadow: var(--ds-shadow-md);
}
.product-media { background: var(--ds-color-surface-alt); }
.product-image { object-fit: contain; padding: .65rem; }
.product-card :deep(.p-card-footer) { background: var(--ds-color-surface-alt); }
.product-name { font-size: .9rem; line-height: 1.6; }
.product-company { font-size: .72rem; }
.final-price { font-size: .9rem; }
.product-reviews-count,.product-features { font-size: .72rem; }
.product-actions :deep(.p-button) { min-height: 2.75rem; font-size: .74rem; }
.product-wishlist :deep(.p-button) { min-width: 2.75rem; min-height: 2.75rem; }
@media (prefers-reduced-motion: reduce) {
  .product-card :deep(.p-card) { transition: none; }
  .product-card:not(.product-card--skeleton):hover :deep(.p-card) { transform: none; }
}

</style>