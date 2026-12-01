import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import ProblemStatement from './ProblemStatement';
import { getAnalysisProblem } from '../data/problems';

describe('ProblemStatement glossary', () => {
  it('links the first use of a term to its definition in a glossary', () => {
    const problem = getAnalysisProblem('florentine_deposit_ledger')!;
    const { container } = render(<ProblemStatement problem={problem} />);

    const links = container.querySelectorAll('.statement-description a.gloss-term');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent('folios');
    expect(links[0]).toHaveAttribute('href', '#gloss-folio');

    const glossary = screen.getByRole('region', { name: 'Glossary' });
    const dfn = glossary.querySelector('dl dt dfn#gloss-folio');
    expect(dfn).toHaveTextContent('folio');

    const quote = glossary.querySelector('dd q');
    expect(quote).toHaveAttribute('cite', 'https://en.wiktionary.org/wiki/folio');
    expect(quote).toHaveTextContent(/account book/);

    expect(
      within(glossary).getByRole('link', { name: 'Wiktionary' }),
    ).toHaveAttribute('href', 'https://en.wiktionary.org/wiki/folio');
    expect(
      within(glossary).getByRole('link', { name: 'CC BY-SA 4.0' }),
    ).toHaveAttribute('rel', expect.stringContaining('license'));
  });

  it('renders no glossary for a problem without one', () => {
    render(
      <ProblemStatement problem={{ title: 'T', description: 'A folio.' }} />,
    );
    expect(screen.queryByRole('region', { name: 'Glossary' })).toBeNull();
    expect(screen.getByText('A folio.')).toBeInTheDocument();
  });
});
