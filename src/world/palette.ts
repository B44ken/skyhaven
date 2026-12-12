import type { Palette } from '../entity/island/model'
import world from './world.json'

/** the world's colors with a theme's overrides on top */
export const palette = (theme?: string) => ({ ...world.palette, ...(world.themes as Record<string, Partial<Palette>>)[theme ?? ''] }) as Palette
