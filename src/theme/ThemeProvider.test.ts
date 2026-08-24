import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMPONENT_TOKENS } from '../tokens/component';
import { cssVarName, emitLayer, mergeEmitted } from '../tokens/emit';
import { GLOBAL_TOKENS } from '../tokens/global';
import { buildSemanticTokens } from '../tokens/brand';
import type { BrandDefinition } from '../tokens/brand';
import { DEFAULT_PRESET } from './presets';
import {
  buildThemeLayers,
  createThemeState,
  themeStateForStorageKey,
} from './ThemeProvider';

const VOLT: BrandDefinition = {
  name: 'Volt',
  accentHex: '#00c16a',
  grayTint: 'sand',
  radius: 'large',
  scaling: 1,
  fontFamily: 'system-ui, sans-serif',
  panelStyle: 'translucent',
};

function mockLocalStorage(entries: Record<string, string>) {
  const store = new Map(Object.entries(entries));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ThemeProvider state helpers', () => {
  it('merges global tokens before semantic tokens so gray tint reaches CSS vars', () => {
    const brand = { ...VOLT, grayTint: 'mauve' as const };
    const semantic = buildSemanticTokens(brand);
    const emitted = mergeEmitted(
      ...buildThemeLayers(GLOBAL_TOKENS, semantic, [COMPONENT_TOKENS]).map(
        emitLayer,
      ),
    );

    const gray9 = cssVarName('gray.9');
    expect(emitted.light[gray9]).toBe(
      emitLayer(semantic).light[gray9],
    );
    expect(emitted.light[gray9]).not.toBe(
      emitLayer(GLOBAL_TOKENS).light[gray9],
    );
  });

  it('loads a new storage key instead of reusing another library theme state', () => {
    const customVolt = { ...VOLT, accentHex: '#ff0000', grayTint: 'olive' as const };
    mockLocalStorage({
      'prism-ui-theme:atlas-web': JSON.stringify({
        brand: DEFAULT_PRESET,
        appearance: 'dark',
      }),
    });

    const voltState = createThemeState(
      'prism-ui-theme:volt',
      [],
      customVolt,
    );
    const atlasState = themeStateForStorageKey(
      voltState,
      'prism-ui-theme:atlas-web',
      [],
      DEFAULT_PRESET,
    );

    expect(atlasState.storageKey).toBe('prism-ui-theme:atlas-web');
    expect(atlasState.brand).toEqual(DEFAULT_PRESET);
    expect(atlasState.appearance).toBe('dark');
  });
});
