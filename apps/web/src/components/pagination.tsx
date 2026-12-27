import type { Page } from '@cms/shared';
import { Button } from './ui';

export function Pagination({
  page,
  onChange,
}: {
  page: Pick<Page<unknown>, 'page' | 'pageSize' | 'total'>;
  onChange: (page: number) => void;
}) {
  const pages = Math.ceil(page.total / page.pageSize);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
      <Button
        small
        variant="secondary"
        disabled={page.page <= 1}
        onClick={() => onChange(page.page - 1)}
      >
        Previous
      </Button>
      <span className="label">
        Page {page.page} of {pages}
      </span>
      <Button
        small
        variant="secondary"
        disabled={page.page >= pages}
        onClick={() => onChange(page.page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
