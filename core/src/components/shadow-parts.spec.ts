import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const COMPONENTS_DIR = join(process.cwd(), 'src/components');

function componentSources(): { name: string; source: string }[] {
  return readdirSync(COMPONENTS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => ({ name: entry.name, file: join(COMPONENTS_DIR, entry.name, `${entry.name}.tsx`) }))
    .flatMap(({ name, file }) => {
      try {
        return [{ name, source: readFileSync(file, 'utf8') }];
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
          return [];
        }
        throw error;
      }
    });
}

function matches(source: string, pattern: RegExp): string[] {
  return [...new Set(Array.from(source.matchAll(pattern), match => match[1]))].sort();
}

describe('shadow parts', () => {
  const components = componentSources();

  it('finds the component sources', () => {
    expect(components.length).toBeGreaterThan(0);
  });

  // Shadow parts are public API. A part that is rendered without @part is styleable by consumers, but missing from
  // the readme and the docs site. A part that is documented without being rendered promises an API that is not there.
  it.each(components)('$name documents exactly the parts it renders', ({ source }) => {
    const documented = matches(source, /^\s*\*\s*@part\s+([\w-]+)/gm);
    const rendered = matches(source, /\bpart="([^"]+)"/g).flatMap(value => value.split(/\s+/));

    expect(source, 'part must be a string literal so that this check can read it').not.toMatch(/\bpart=\{/);
    expect([...new Set(rendered)].sort()).toEqual(documented);
  });
});
