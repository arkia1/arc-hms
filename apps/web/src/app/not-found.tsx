import { ButtonLink } from '@/components/ui';

export default function NotFound() {
  return (
    <main id="main" className="page py-16">
      <h1>This page does not exist</h1>
      <p className="mt-3 mb-6 text-lg text-muted">
        The address may be wrong, or the page was removed.
      </p>
      <ButtonLink href="/">Go to the home page</ButtonLink>
    </main>
  );
}
