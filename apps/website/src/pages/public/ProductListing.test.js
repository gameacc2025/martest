import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'

const { getProducts, getRetailCatalog, getCategories, getBrands, addCartItem, routeState, authState, hasAnyPermission } = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getRetailCatalog: vi.fn(),
  addCartItem: vi.fn(),
  getCategories: vi.fn(),
  getBrands: vi.fn(),
  routeState: { current: null },
  authState: { isAuthenticated: false, isCustomer: false },
  hasAnyPermission: vi.fn(() => false),
}))
vi.mock('vue-router', () => ({ useRoute: () => routeState.current, RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
vi.mock('../../stores/products', () => ({ useProductsStore: () => ({ getProducts, getRetailCatalog, getCategories, getBrands }) }))
vi.mock('../../stores/cart', () => ({ useCartStore: () => ({ addItem: addCartItem }) }))
vi.mock('../../stores/auth', () => ({ useAuthStore: () => ({ ...authState, hasAnyPermission }) }))
import ProductListing from './ProductListing.vue'

const productFixture = (overrides = {}) => ({
  id: 42, title: 'مودم فیبر نوری', brand: 'FiberPro', model: 'XG-1200', sku: 'FP-XG1200',
  retailEnabled: true, inStock: true, finalPrice: 1200000, company: { name: 'تأمین‌کننده آزمایشی', isVerified: true },
  prices: [{ price: 1200000 }], images: [{ isPrimary: true, url: '/product-42.png' }],
  category: { id: 7, nameFa: 'فیبر نوری' }, categoryId: 7, ...overrides,
})
const mountListing = () => mount(ProductListing, { global: { stubs: {
  RouterLink: { props: ['to'], template: '<a :data-route="to.name" :data-product-id="to.params?.id" :data-category="to.query?.category"><slot /></a>' },
} } })

describe('Website Product Listing — Telecom Market.html reference', () => {
  let wrapper
  beforeEach(() => {
    vi.clearAllMocks()
    routeState.current = reactive({ name: 'products', query: { category: '7' } })
    authState.isAuthenticated = false
    authState.isCustomer = false
    hasAnyPermission.mockReset().mockReturnValue(false)
    getCategories.mockResolvedValue([{ id: 7, nameFa: 'فیبر نوری', productCount: 12 }])
    getBrands.mockResolvedValue([{ id: 'FiberPro', name: 'FiberPro', productCount: 6 }])
    getProducts.mockResolvedValue({ data: [productFixture()], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } })
    getRetailCatalog.mockResolvedValue({ data: [productFixture()], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } })
    addCartItem.mockReset().mockReturnValue(true)
  })
  afterEach(() => { wrapper?.unmount(); wrapper = undefined })

  it('loads published products with the route category and supported default ordering', async () => {
    wrapper = mountListing()
    await flushPromises()
    expect(getCategories).toHaveBeenCalledOnce()
    expect(getBrands).toHaveBeenCalledOnce()
    expect(getProducts).toHaveBeenCalledWith(expect.objectContaining({
      page: 1, limit: 24, status: 'PUBLISHED', categoryId: 7, sortBy: 'createdAt', sortOrder: 'desc',
    }))
    expect(wrapper.find('.prods').exists()).toBe(true)
    expect(wrapper.find('.bar').text()).toContain('۱ محصول')
    expect(wrapper.find('.ph h1').text()).toBe('همه محصولات')
  })

  it('renders the reference breadcrumb, filter sidebar and product-card markup', async () => {
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.catalogue-breadcrumb').exists()).toBe(true)
    expect(wrapper.find('.catalogue-breadcrumb .breadcrumb').exists()).toBe(true)
    expect(wrapper.find('.catalogue-breadcrumb').element.nextElementSibling.classList.contains('ph')).toBe(true)
    expect(wrapper.find('.breadcrumb').text()).toContain('صفحه اصلی')
    expect(wrapper.find('.breadcrumb').text()).toContain('همه محصولات')
    expect(wrapper.find('.fl').exists()).toBe(true)
    expect(wrapper.find('.filter-select').exists()).toBe(true)
    expect(wrapper.find('.products-area .prods').exists()).toBe(true)
    expect(wrapper.find('.lay').exists()).toBe(true)
    expect(wrapper.find('.p .im').exists()).toBe(true)
  })

  it('loads the retail-only catalogue through the dedicated retail API', async () => {
    routeState.current.query = { retail: '1' }
    wrapper = mountListing()
    await flushPromises()
    expect(getRetailCatalog).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 24 }))
    expect(getProducts).not.toHaveBeenCalled()
    expect(wrapper.find('.filter-select').element.value).toBe('retail')
  })

  it('recognizes the real public API prices projection without a synthetic finalPrice field', async () => {
    getRetailCatalog.mockResolvedValueOnce({
      data: [productFixture({ finalPrice: undefined, price: undefined, prices: [{ minQuantity: 1, maxQuantity: null, price: '975000', validFrom: '2026-01-01T00:00:00.000Z', validTo: null }] })],
      meta: { page: 1, limit: 24, total: 1, totalPages: 1 },
    })
    routeState.current.query = { retail: '1' }
    wrapper = mountListing()
    await flushPromises()

    expect(wrapper.find('.products-area .p .pr').text()).toContain('۹۷۵')
    expect(wrapper.find('.products-area .p .pr').text()).not.toContain('قیمت با استعلام')
  })

  it('links products to the existing product-details route', async () => {
    wrapper = mountListing()
    await flushPromises()
    const link = wrapper.find('.products-area .p .im')
    expect(link.attributes('data-route')).toBe('product-details')
    expect(link.attributes('data-product-id')).toBe('42')
  })

  it('adds retail-enabled in-stock products to the customer cart', async () => {
    routeState.current.query = { retail: '1' }
    wrapper = mountListing()
    await flushPromises()
    const button = wrapper.find('.p .ac button')
    expect(button.exists()).toBe(true)
    await button.trigger('click')
    expect(addCartItem).toHaveBeenCalledWith(expect.objectContaining({ id: 42, price: 1200000 }), 1)
    expect(wrapper.find('[role="status"]').text()).toContain('محصول به سبد خرید اضافه شد')
  })

  it('does not offer a retail cart action to Company or STAFF contexts', async () => {
    authState.isAuthenticated = true
    authState.isCustomer = false
    routeState.current.query = { retail: '1' }
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.p .ac button:not(.compare-toggle)').exists()).toBe(false)
  })

  it('uses text-free product skeletons while loading', async () => {
    getProducts.mockImplementation(() => new Promise(() => {}))
    wrapper = mountListing()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.product-loading-grid').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('در حال دریافت محصولات')
  })

  it('shows inquiry actions only to authenticated company/staff users with permission', async () => {
    authState.isAuthenticated = true
    authState.isCustomer = false
    hasAnyPermission.mockReturnValue(true)
    getProducts.mockResolvedValueOnce({ data: [productFixture({ retailEnabled: false, salesMode: 'INQUIRY_ONLY', prices: [] })], meta: { total: 1, totalPages: 1 } })
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.ph').text()).toContain('ثبت استعلام سازمانی')
    expect(wrapper.find('.p .ac').text()).toContain('استعلام قیمت')
  })

  it('keeps inquiry actions hidden for CUSTOMER even when a stale permission exists', async () => {
    authState.isAuthenticated = true
    authState.isCustomer = true
    hasAnyPermission.mockReturnValue(true)
    getProducts.mockResolvedValueOnce({ data: [productFixture({ retailEnabled: false, salesMode: 'INQUIRY_ONLY', prices: [] })], meta: { total: 1, totalPages: 1 } })
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.ph').text()).toContain('ثبت استعلام سازمانی از پنل شرکت انجام می‌شود')
    expect(wrapper.find('.p .ac').text()).not.toContain('استعلام قیمت')
    expect(wrapper.find('.p .ac').text()).toContain('مشاهده')
  })

  it('renders supplier verification, category, SKU and price from live product data', async () => {
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.p .br').text()).toContain('FiberPro')
    expect(wrapper.find('.p .br').text()).toContain('تأییدشده')
    expect(wrapper.find('.p .sk').text()).toContain('FP-XG1200')
    expect(wrapper.find('.p .im em').text()).toContain('فیبر نوری')
    expect(wrapper.find('.p .pr').text()).toContain('ریال')
  })

  it('filters inquiry-only products without fabricating a price', async () => {
    getProducts.mockResolvedValueOnce({ data: [productFixture({ id: 43, retailEnabled: false, prices: [] })], meta: { total: 1, totalPages: 1 } })
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.p .pr').text()).toContain('قیمت با استعلام')
  })

  it('announces catalogue loading errors accessibly', async () => {
    getProducts.mockRejectedValueOnce(new Error('offline'))
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.empty-state').text()).toContain('دریافت محصولات ناموفق بود')
    expect(wrapper.find('.empty-state button').exists()).toBe(true)
  })

  it('shows an empty catalogue state', async () => {
    getProducts.mockResolvedValueOnce({ data: [], meta: { total: 0, totalPages: 0 } })
    wrapper = mountListing()
    await flushPromises()
    expect(wrapper.find('.empty-state').text()).toContain('محصولی یافت نشد')
  })

  it('keeps route-query category changes connected to product loading', async () => {
    wrapper = mountListing()
    await flushPromises()
    getProducts.mockClear()
    routeState.current.query.category = '9'
    await flushPromises()
    expect(getProducts).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 9, status: 'PUBLISHED' }))
  })
})

describe('Storefront enhancements', () => {
  let wrapper
  beforeEach(() => {
    vi.clearAllMocks()
    routeState.current = reactive({ name: 'products', query: { category: '7' } })
    authState.isAuthenticated = false
    authState.isCustomer = false
    hasAnyPermission.mockReset().mockReturnValue(false)
    getCategories.mockResolvedValue([{ id: 7, nameFa: 'فیبر نوری', productCount: 12 }])
    getBrands.mockResolvedValue([{ id: 'FiberPro', name: 'FiberPro', productCount: 6 }])
    getProducts.mockResolvedValue({ data: [productFixture()], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } })
    getRetailCatalog.mockResolvedValue({ data: [productFixture()], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } })
  })
  afterEach(() => { wrapper?.unmount(); wrapper = undefined })
  
  
  it('loads brands from the public brand API and applies a brand filter across pages', async () => {
    wrapper = mountListing()
    await flushPromises()
    const brandInput = wrapper.find('input[name="catalog-brand"]')
    expect(brandInput.exists()).toBe(true)
    await brandInput.setValue()
    await flushPromises()
    expect(getProducts).toHaveBeenLastCalledWith(expect.objectContaining({ brand: 'FiberPro' }))
  });
  
  it('reads a homepage brand deep link and sends it to the public products API', async () => {
    routeState.current.query = { brand: 'FiberPro' }
    wrapper = mountListing()
    await flushPromises()
    expect(getProducts).toHaveBeenCalledWith(expect.objectContaining({ brand: 'FiberPro' }))
  });
  
  it('sorts prices explicitly within the loaded page and delegates featured ordering to the server', async () => {
    getProducts.mockResolvedValueOnce({
      data: [
        productFixture({ id: 42, title: 'گران‌تر', retailEnabled: true, finalPrice: 2000000, prices: [{ price: 2000000 }] }),
        productFixture({ id: 43, title: 'ارزان‌تر', retailEnabled: true, finalPrice: 900000, prices: [{ price: 900000 }] }),
      ],
      meta: { total: 2, totalPages: 1 },
    })
    wrapper = mountListing()
    await flushPromises()
    const sort = wrapper.find('.bar select')
    await sort.setValue('price')
    await flushPromises()
    expect(getProducts).toHaveBeenLastCalledWith(expect.objectContaining({ sortBy: 'createdAt', sortOrder: 'desc' }))
    expect(wrapper.findAll('.p h3').map(node => node.text())).toEqual(['ارزان‌تر', 'گران‌تر'])
    await sort.setValue('featured')
    await flushPromises()
    expect(getProducts).toHaveBeenLastCalledWith(expect.objectContaining({ sortBy: 'isFeatured', sortOrder: 'desc' }))
  });
  
  it('compares up to three already-loaded products without persistence', async () => {
    getProducts.mockResolvedValueOnce({
      data: [
        productFixture({ id: 42 }),
        productFixture({ id: 43, title: 'روتر دوم' }),
        productFixture({ id: 44, title: 'روتر سوم' }),
        productFixture({ id: 45, title: 'روتر چهارم' }),
      ],
      meta: { total: 4, totalPages: 1 },
    })
    wrapper = mountListing()
    await flushPromises()
    const buttons = wrapper.findAll('.compare-toggle')
    await buttons[0].trigger('click')
    await buttons[1].trigger('click')
    expect(wrapper.find('.compare-toolbar').exists()).toBe(true)
    await wrapper.find('.compare-toolbar .btn.b1').trigger('click')
    expect(wrapper.find('.compare-table-wrap table').exists()).toBe(true)
    await buttons[2].trigger('click')
    await buttons[3].trigger('click')
    expect(wrapper.find('.compare-error').text()).toContain('حداکثر سه محصول')
    expect(wrapper.text()).toContain('ذخیره‌سازی دائمی ندارد')
  });
  
})
