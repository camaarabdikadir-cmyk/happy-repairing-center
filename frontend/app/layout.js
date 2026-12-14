import "./globals.css";
export const metadata = {
  title: "Happy Repairing Center",
  description: "System for managing repairs, sales, and inventory.",
};
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/icon.jpg" type="image/jpeg" />
      </head>
      <body>{children}</body>
    </html>
  );
}
