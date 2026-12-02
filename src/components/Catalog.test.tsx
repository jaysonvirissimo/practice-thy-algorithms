import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import Catalog from './Catalog';
import { ANALYSIS_PROBLEMS, PROBLEMS } from '../data/problems';
import { markAnalysisSolved, markSolved } from '../data/storage';

beforeEach(() => localStorage.clear());

describe('Catalog', () => {
  it('shows a solved seal only for solved problems and never "Ruby soon"', () => {
    markSolved('contains_duplicate', 'typescript');
    render(<Catalog problems={PROBLEMS} onSelect={vi.fn()} />);

    const invoice = screen.getByRole('button', { name: /Twice-Paid Invoice/ });
    expect(within(invoice).getByLabelText('Solved')).toBeInTheDocument();
    expect(within(invoice).getByText('TS')).toBeInTheDocument();

    // An unsolved problem has no seal.
    const seal = screen.getByRole('button', { name: /Missing Seal/ });
    expect(within(seal).queryByLabelText('Solved')).not.toBeInTheDocument();

    // The stale M1 badge is gone.
    expect(screen.queryByText(/Ruby soon/i)).not.toBeInTheDocument();
  });

  it('lists analysis problems under Foundations with their own solved seal', () => {
    markAnalysisSolved('masons_guild_roll');
    render(
      <Catalog
        problems={PROBLEMS}
        analysis={ANALYSIS_PROBLEMS}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText('Foundations', { selector: '.rubric' })).toBeInTheDocument();
    const roll = screen.getByRole('button', { name: /Masons' Guild Roll/ });
    expect(within(roll).getByLabelText('Solved')).toBeInTheDocument();
    const ledger = screen.getByRole('button', { name: /Florentine Deposit Ledger/ });
    expect(within(ledger).queryByLabelText('Solved')).not.toBeInTheDocument();
  });

  it('erases progress only after the inline confirmation', () => {
    markSolved('contains_duplicate', 'typescript');
    markAnalysisSolved('masons_guild_roll');
    render(
      <Catalog
        problems={PROBLEMS}
        analysis={ANALYSIS_PROBLEMS}
        onSelect={vi.fn()}
      />,
    );
    const solvedSeals = () => screen.queryAllByLabelText('Solved');
    expect(solvedSeals()).toHaveLength(2);

    // The confirm step is hidden until the control is clicked.
    expect(screen.queryByTestId('reset-progress-confirm')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reset progress/i }));
    expect(screen.getByText(/erase saved code/i)).toBeInTheDocument();

    // "Keep" cancels without touching storage.
    fireEvent.click(screen.getByRole('button', { name: /^keep$/i }));
    expect(screen.queryByTestId('reset-progress-confirm')).not.toBeInTheDocument();
    expect(solvedSeals()).toHaveLength(2);

    // Confirming erases progress and the seals disappear without a remount.
    fireEvent.click(screen.getByRole('button', { name: /reset progress/i }));
    fireEvent.click(screen.getByTestId('reset-progress-confirm'));
    expect(solvedSeals()).toHaveLength(0);
    expect(localStorage.getItem('pta:solved:contains_duplicate')).toBeNull();
    expect(localStorage.getItem('pta:answered:masons_guild_roll')).toBeNull();
    expect(screen.getByRole('button', { name: /reset progress/i })).toBeInTheDocument();
  });

  it('filters analysis problems by title and hides an empty section', () => {
    render(
      <Catalog
        problems={PROBLEMS}
        analysis={ANALYSIS_PROBLEMS}
        onSelect={vi.fn()}
      />,
    );
    const search = screen.getByRole('searchbox', { name: /search problems/i });

    fireEvent.change(search, { target: { value: 'tithe' } });
    expect(screen.getByRole('button', { name: /Reeve's Tithe Count/ })).toBeInTheDocument();
    expect(screen.queryByText('Index of Problems')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'two sum' } });
    expect(screen.queryByText('Foundations', { selector: '.rubric' })).not.toBeInTheDocument();
  });
});
