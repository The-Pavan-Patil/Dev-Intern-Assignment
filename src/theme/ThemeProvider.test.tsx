// @vitest-environment happy-dom

import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BrandDefinition } from '../tokens/brand';
import { buildSemanticTokens } from '../tokens/brand';
import { emitLayer } from '../tokens/emit';
import { GLOBAL_TOKENS } from '../tokens/global';
import type { ThemeContextValue } from './ThemeProvider';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './useTheme';

const VOLT: BrandDefinition = {
  name: 'Volt',
  accentHex: '#00c16a',
  grayTint: 'sand',
  radius: 'large',
  scaling: 1,
  fontFamily: 'system-ui',
  panelStyle: 'translucent',
};

const ATLAS: BrandDefinition = {
  name: 'Atlas',
  accentHex: '#ff5310',
  grayTint: 'gray',
  radius: 'small',
  scaling: 0.9,
  fontFamily: 'Arial',
  panelStyle: 'solid',
};

function Probe({ onTheme }: { onTheme: (theme: ThemeContextValue) => void }) {
  const theme = useTheme();
  useEffect(() => onTheme(theme), [onTheme, theme]);
  return null;
}

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}

describe('ThemeProvider', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    const storage = memoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true,
    });
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    container?.remove();
  });

  it('lets the semantic gray ramp override the global neutral ramp', () => {
    let theme: ThemeContextValue | undefined;
    act(() => {
      root.render(
        <ThemeProvider defaultPreset={VOLT} storageKey="theme:volt">
          <Probe onTheme={(value) => { theme = value; }} />
        </ThemeProvider>,
      );
    });

    const semanticGray = emitLayer(buildSemanticTokens(VOLT)).light[
      '--ev-gray-9'
    ];
    const globalGray = emitLayer(GLOBAL_TOKENS).light['--ev-gray-9'];
    expect(semanticGray).not.toBe(globalGray);
    expect(theme?.emitted.light['--ev-gray-9']).toBe(semanticGray);

    const before = theme?.emitted.light['--ev-gray-9'];
    act(() => theme?.setBrand({ ...VOLT, grayTint: 'mauve' }));
    expect(theme?.emitted.light['--ev-gray-9']).not.toBe(before);
  });

  it('reloads and restores all theme settings when storageKey changes', () => {
    const voltCustom: BrandDefinition = {
      ...VOLT,
      name: 'Custom',
      accentHex: '#e93d82',
      grayTint: 'mauve',
      radius: 'full',
      scaling: 1.1,
      fontFamily: 'Avenir',
      panelStyle: 'solid',
    };
    localStorage.setItem(
      'theme:volt',
      JSON.stringify({ brand: voltCustom, appearance: 'dark' }),
    );

    let theme: ThemeContextValue | undefined;
    const onTheme = (value: ThemeContextValue) => { theme = value; };
    const renderLibrary = (
      storageKey: string,
      defaultPreset: BrandDefinition,
    ) => {
      act(() => {
        root.render(
          <ThemeProvider
            defaultPreset={defaultPreset}
            storageKey={storageKey}
          >
            <Probe onTheme={onTheme} />
          </ThemeProvider>,
        );
      });
    };

    renderLibrary('theme:volt', VOLT);
    expect(theme?.brand).toEqual(voltCustom);
    expect(theme?.appearance).toBe('dark');

    renderLibrary('theme:atlas', ATLAS);
    expect(theme?.brand).toEqual(ATLAS);
    expect(theme?.appearance).toBe('light');

    const atlasCustom = {
      ...ATLAS,
      radius: 'medium' as const,
      panelStyle: 'translucent' as const,
    };
    act(() => {
      theme?.setBrand(atlasCustom);
      theme?.setAppearance('dark');
    });
    renderLibrary('theme:volt', VOLT);
    expect(theme?.brand).toEqual(voltCustom);
    expect(theme?.appearance).toBe('dark');

    renderLibrary('theme:atlas', ATLAS);
    expect(theme?.brand).toEqual(atlasCustom);
    expect(theme?.appearance).toBe('dark');
  });
});
