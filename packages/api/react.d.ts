import type { ComponentType } from 'react'
import type { MaesterContext, MaesterTenant, MaesterTheme } from './index.js'

export interface PromiseState<T> {
  data: T | undefined
  error: Error | undefined
  isLoading: boolean
  reload(): void
}

export declare function usePromise<T>(read: () => Promise<T> | T, deps?: unknown[]): PromiseState<T>
export declare function useContext(): MaesterContext | undefined
export declare function useTenants(): PromiseState<MaesterTenant[]>
export declare function useGraph<T = any>(path: string | null | undefined, options?: { all?: boolean; tenantId?: string }): PromiseState<T>
export declare function useTheme(): MaesterTheme
export declare function mount(Command: ComponentType): void
