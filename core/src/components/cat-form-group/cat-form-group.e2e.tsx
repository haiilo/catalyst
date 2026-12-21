import { describe, it, expect } from 'vitest';
import { render, h, waitForStable } from '@stencil/vitest';

async function markers(content: unknown) {
  const { root } = await render(<div>{content}</div>);
  const inputs = Array.from(root.querySelectorAll<HTMLCatInputElement>('cat-input'));
  for (const input of inputs) {
    await waitForStable(input);
  }
  return inputs.map(input => input.requiredMarker);
}

describe('cat-form-group', () => {
  it('renders', async () => {
    const { root } = await render(<cat-form-group />);
    await expect.element(root).toHaveClass('hydrated');
  });

  it('auto marks the optional fields when most fields are required', async () => {
    const result = await markers(
      <cat-form-group>
        <cat-input label="Required" required />
        <cat-input label="Required" required />
        <cat-input label="Optional" />
      </cat-form-group>
    );
    expect(result).toEqual(['optional', 'optional', 'optional']);
  });

  it('auto marks the required fields when most fields are optional', async () => {
    const result = await markers(
      <cat-form-group>
        <cat-input label="Required" required />
        <cat-input label="Optional" />
        <cat-input label="Optional" />
      </cat-form-group>
    );
    expect(result).toEqual(['required', 'required', 'required']);
  });

  it('auto marks the optional fields when the counts are equal', async () => {
    const result = await markers(
      <cat-form-group>
        <cat-input label="Required" required />
        <cat-input label="Optional" />
      </cat-form-group>
    );
    expect(result).toEqual(['optional', 'optional']);
  });

  it('keeps field markers ending in "!"', async () => {
    const result = await markers(
      <cat-form-group requiredMarker="none">
        <cat-input label="Optional" />
        <cat-input label="Optional" requiredMarker="optional!" />
        <cat-input label="Required" required requiredMarker="required!" />
      </cat-form-group>
    );
    expect(result).toEqual(['none', 'optional!', 'required!']);
  });
});
