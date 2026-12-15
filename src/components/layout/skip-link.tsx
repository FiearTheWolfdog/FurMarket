// The first thing a keyboard user reaches: a way past the header straight to the page content.
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:font-medium focus:text-primary-fg"
    >
      Skip to main content
    </a>
  );
}
