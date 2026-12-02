import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sourcePath = [
  resolve(process.cwd(), 'apps/website/src/pages/public/Products.vue'),
  resolve(process.cwd(), 'src/pages/public/Products.vue'),
].find(existsSync)
if (!sourcePath) throw new Error('Could not locate the Website products page source file')
const source = readFileSync(sourcePath, 'utf8')

describe('Website public product comparison', () => {
  it('compares only already-loaded public product fields without persistence', () => {
    expect(source).toContain('const compareItems = ref([])')
    expect(source).toContain('compareItems.value.length >= 3')
    expect(source).toContain('compareItems.value = [...compareItems.value, product]')
    expect(source).toContain('product.brand')
    expect(source).toContain('product.sku || product.catalogCode')
    expect(source).toContain('product.category?.nameFa || product.category?.name')
    expect(source).toContain('productPriceLabel(product)')
    expect(source).toContain('productSalesMode(product)')
    expect(source).toContain('در حساب کاربری ذخیره نمی‌شود')
    expect(source).not.toContain('localStorage')
    expect(source).not.toContain('sessionStorage')
    expect(source).not.toContain('compareApi')
  })

  it('exposes accessible compare controls and a limit announcement', () => {
    expect(source).toContain(':aria-pressed="isInCompare(product.id)"')
    expect(source).toContain('role="region" aria-label="مقایسه محصولات"')
    expect(source).toContain('role="status" aria-live="polite"')
    expect(source).toContain('حداکثر سه محصول')
    expect(source).toContain('clearCompare')
    expect(source).toContain('route.query.category')
    expect(source).toContain("query: { ...route.query, category: String(categoryId) }")
    expect(source).toContain('delete query.category')
  })
})
