import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const sourcePath = [
  resolve(process.cwd(), 'apps/website/src/pages/public/ContactUs.vue'),
  resolve(process.cwd(), 'src/pages/public/ContactUs.vue'),
].find(existsSync)
if (!sourcePath) throw new Error('Could not locate the Website contact page source file')
const source = readFileSync(sourcePath, 'utf8')

describe('Website Contact Us CMS content', () => {
  it('sanitizes CMS HTML before rendering it', () => {
    expect(source).toContain(\"import { renderArticleContent } from '../../utils/sanitizeHtml'\")
    expect(source).toContain('v-html="renderArticleContent(pageContent)"')
    expect(source).not.toContain('v-html="pageContent.content"')
  })
})
