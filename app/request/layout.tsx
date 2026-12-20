import "../app.css";

/**
 * A shop's hosted request page (Website Form, migration 232). Its own layout
 * so it loads a stylesheet (the root layout loads none) and carries none of
 * the marketing site's menu, footer or Meta Pixel: the visitor came to the
 * shop, not to Altair.
 */
export default function WebsiteFormRequestLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-full bg-white text-stone-900">{children}</div>;
}
