import Link from "next/link";

// Shown for any address that does not exist on the site.
export default function NotFound() {
  return (
    <main>
      <section className="section">
        <div className="container">
          <p className="eyebrow">Page not found</p>
          <h1>We can't find that page</h1>
          <p className="lead">The address may have changed, or the page may have been removed.</p>
          <div className="actions">
            <Link className="button" href="/">
              Back to the home page
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
