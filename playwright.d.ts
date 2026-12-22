import type { Browser, Page } from 'playwright'
import type { Options, Report } from './index.js'

export type PageAdapter = {
  save(page: Page, day: string): string | Promise<string>
  load(page: Page, stored: string): string | Promise<string>
}
export function checkPages(browser: Browser, adapter: PageAdapter, options?: Options): Promise<Report>
