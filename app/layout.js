import "./globals.css";

export const metadata = {
  title: "Airbnb LP Generator",
  description: "AirbnbのURLからランディングページを自動生成",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
