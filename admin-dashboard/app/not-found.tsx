import Link from "next/link";

export default function NotFound() {
  return (
    <div className="not-found">
      <strong>404</strong>
      <h1>This page doesn&apos;t exist</h1>
      <p>The address you opened is not part of the dashboard. Check the link, or go back to a page that works.</p>
      <div className="not-found-actions">
        <Link className="btn btn-maroon" href="/map">Back to live map</Link>
        <Link className="btn btn-white" href="/login">Sign in page</Link>
      </div>
    </div>
  );
}
